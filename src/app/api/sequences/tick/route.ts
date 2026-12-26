import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import {
  findLogByIdempotencyKey,
  getMonthlyUsage,
  getOrCreateAccountAddon,
  getSequenceById,
  getTodaySentCount,
  incrementUsage,
  insertOrUpdateLog,
  listDueEnrollments,
  listUnsubscribes,
  updateEnrollment,
} from '@/lib/server/addon-store';
import { renderTemplateWithFallbacks } from '@/lib/email-variables';
import { sendTransactionalEmail } from '@/lib/server/mailer';

async function runScheduler(filterAccountId?: string) {
  const now = new Date();
  const due = await listDueEnrollments(now.toISOString());
  const results: { enrollmentId: string; status: string; reason?: string }[] = [];

  for (const enr of due) {
    if (filterAccountId && enr.accountId !== filterAccountId) continue;

    const seq = await getSequenceById(enr.sequenceId);
    if (!seq || seq.status !== 'active') continue;

    const step = seq.steps[enr.currentStep];
    if (!step) {
      await updateEnrollment(enr.id, { status: 'completed', nextRunAt: null, stoppedReason: 'All steps completed' });
      results.push({ enrollmentId: enr.id, status: 'completed' });
      continue;
    }

    const account = await getOrCreateAccountAddon(enr.accountId, enr.leadEmail);
    if (!account.addonEnabled) {
      results.push({ enrollmentId: enr.id, status: 'skipped', reason: 'Add-on disabled' });
      continue;
    }

    const unsubs = await listUnsubscribes(account.accountId);
    if (seq.stopOnUnsubscribe && unsubs.some((u) => u.email.toLowerCase() === enr.leadEmail.toLowerCase())) {
      await updateEnrollment(enr.id, { status: 'unsubscribed', nextRunAt: null, stoppedReason: 'Unsubscribed' });
      results.push({ enrollmentId: enr.id, status: 'unsubscribed' });
      continue;
    }

    const [usage, todaySent] = await Promise.all([
      getMonthlyUsage(account.accountId),
      getTodaySentCount(account.accountId),
    ]);
    const effectiveDailyCap = Math.min(account.dailyEmailLimit, seq.dailyLimit);
    if (usage.emailsSent >= account.monthlyEmailLimit || todaySent >= effectiveDailyCap) {
      const tomorrow = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
      await updateEnrollment(enr.id, { nextRunAt: tomorrow });
      results.push({ enrollmentId: enr.id, status: 'deferred', reason: 'Daily or monthly cap reached' });
      continue;
    }

    const idempotencyKey = `seq-${enr.id}-step-${step.stepOrder}`;
    const existingLog = await findLogByIdempotencyKey(idempotencyKey);
    if (existingLog && existingLog.status !== 'failed') {
      // Already sent — advance without duplicate send
      const nextStep = seq.steps[enr.currentStep + 1];
      if (nextStep) {
        const delayMs = (nextStep.delayDays * 24 + nextStep.delayHours) * 3600 * 1000;
        await updateEnrollment(enr.id, {
          currentStep: enr.currentStep + 1,
          nextRunAt: new Date(now.getTime() + delayMs).toISOString(),
          retryCount: 0,
        });
      } else {
        await updateEnrollment(enr.id, { status: 'completed', nextRunAt: null, retryCount: 0 });
      }
      results.push({ enrollmentId: enr.id, status: 'deduplicated' });
      continue;
    }

    const subject = renderTemplateWithFallbacks(step.subjectTpl, enr.leadContext);
    const html = renderTemplateWithFallbacks(step.bodyHtmlTpl, enr.leadContext);

    const sendRes = await sendTransactionalEmail({
      account,
      toEmail: enr.leadEmail,
      subject,
      html,
      idempotencyKey,
      includeUnsubscribe: true,
    });

    if (!sendRes.ok) {
      const retries = enr.retryCount + 1;
      await insertOrUpdateLog({
        id: existingLog?.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        accountId: account.accountId,
        leadId: enr.leadId,
        sequenceId: seq.id,
        stepId: step.id,
        enrollmentId: enr.id,
        idempotencyKey,
        providerMessageId: null,
        toEmail: enr.leadEmail,
        subject,
        status: 'failed',
        errorMessage: sendRes.error,
        sentAt: null,
        openedAt: null,
        clickedAt: null,
        repliedAt: null,
        createdAt: now.toISOString(),
      });

      if (retries >= 3 || sendRes.code === 'unverified_sender' || sendRes.code === 'missing_key') {
        await updateEnrollment(enr.id, {
          status: 'failed',
          retryCount: retries,
          nextRunAt: null,
          stoppedReason: sendRes.error,
        });
      } else {
        await updateEnrollment(enr.id, {
          retryCount: retries,
          nextRunAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
        });
      }
      results.push({ enrollmentId: enr.id, status: 'failed', reason: sendRes.error });
      continue;
    }

    await insertOrUpdateLog({
      id: existingLog?.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      accountId: account.accountId,
      leadId: enr.leadId,
      sequenceId: seq.id,
      stepId: step.id,
      enrollmentId: enr.id,
      idempotencyKey,
      providerMessageId: sendRes.providerMessageId,
      toEmail: enr.leadEmail,
      subject,
      status: 'sent',
      errorMessage: '',
      sentAt: now.toISOString(),
      openedAt: null,
      clickedAt: null,
      repliedAt: null,
      createdAt: now.toISOString(),
    });
    await incrementUsage(account.accountId, 'emailsSent');

    const nextStep = seq.steps[enr.currentStep + 1];
    if (nextStep) {
      const delayMs = (nextStep.delayDays * 24 + nextStep.delayHours) * 3600 * 1000;
      await updateEnrollment(enr.id, {
        currentStep: enr.currentStep + 1,
        nextRunAt: new Date(now.getTime() + delayMs).toISOString(),
        retryCount: 0,
      });
    } else {
      await updateEnrollment(enr.id, { status: 'completed', nextRunAt: null, retryCount: 0 });
    }
    results.push({ enrollmentId: enr.id, status: 'sent' });
  }

  return results;
}

async function authorizeTick(req: NextRequest): Promise<{ ok: boolean; accountId?: string }> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { ok: true };
  }
  const user = await getSessionUser();
  if (user) return { ok: true, accountId: user.accountId };
  return { ok: false };
}

export async function GET(req: NextRequest) {
  const auth = await authorizeTick(req);
  if (!auth.ok) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const results = await runScheduler(auth.accountId);
  return NextResponse.json({ processed: results.length, results });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeTick(req);
  if (!auth.ok) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const results = await runScheduler(auth.accountId);
  return NextResponse.json({ processed: results.length, results });
}
