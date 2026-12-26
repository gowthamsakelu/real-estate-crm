import { NextRequest, NextResponse } from 'next/server';
import { requireAddonSession } from '@/lib/server/guards';
import {
  getMonthlyUsage,
  getTodaySentCount,
  incrementUsage,
  insertOrUpdateLog,
  listUnsubscribes,
} from '@/lib/server/addon-store';
import { sendTransactionalEmail } from '@/lib/server/mailer';

export async function POST(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const { account } = guard;
  const body = await req.json().catch(() => ({}));
  const toEmail = String(body.toEmail || '').trim().toLowerCase();
  const leadId = String(body.leadId || '');
  const subject = String(body.subject || '').trim();
  const bodyHtml = String(body.bodyHtml || '').trim();

  if (!toEmail || !toEmail.includes('@') || !subject || !bodyHtml) {
    return NextResponse.json({ error: 'Recipient email, subject, and body are required.' }, { status: 400 });
  }

  const unsubs = await listUnsubscribes(account.accountId);
  if (unsubs.some((u) => u.email.toLowerCase() === toEmail)) {
    return NextResponse.json({ error: 'Recipient has unsubscribed from emails.' }, { status: 409 });
  }

  const usage = await getMonthlyUsage(account.accountId);
  if (usage.emailsSent >= account.monthlyEmailLimit) {
    return NextResponse.json(
      { error: `Monthly email limit (${account.monthlyEmailLimit}) reached.` },
      { status: 429 }
    );
  }

  const todaySent = await getTodaySentCount(account.accountId);
  if (todaySent >= account.dailyEmailLimit) {
    return NextResponse.json(
      { error: `Daily sending limit (${account.dailyEmailLimit}) reached.` },
      { status: 429 }
    );
  }

  const idempotencyKey = `single-${account.accountId}-${leadId || toEmail}-${Date.now()}`;
  const sendRes = await sendTransactionalEmail({
    account,
    toEmail,
    subject,
    html: bodyHtml,
    idempotencyKey,
    includeUnsubscribe: true,
  });

  const now = new Date().toISOString();
  if (!sendRes.ok) {
    await insertOrUpdateLog({
      id: `log-${Date.now()}`,
      accountId: account.accountId,
      leadId,
      sequenceId: null,
      stepId: null,
      enrollmentId: null,
      idempotencyKey,
      providerMessageId: null,
      toEmail,
      subject,
      status: 'failed',
      errorMessage: sendRes.error,
      sentAt: null,
      openedAt: null,
      clickedAt: null,
      repliedAt: null,
      createdAt: now,
    });
    return NextResponse.json({ error: sendRes.error, code: sendRes.code }, { status: 400 });
  }

  await insertOrUpdateLog({
    id: `log-${Date.now()}`,
    accountId: account.accountId,
    leadId,
    sequenceId: null,
    stepId: null,
    enrollmentId: null,
    idempotencyKey,
    providerMessageId: sendRes.providerMessageId,
    toEmail,
    subject,
    status: 'sent',
    errorMessage: '',
    sentAt: now,
    openedAt: null,
    clickedAt: null,
    repliedAt: null,
    createdAt: now,
  });

  const nextUsage = await incrementUsage(account.accountId, 'emailsSent');
  return NextResponse.json({ ok: true, providerMessageId: sendRes.providerMessageId, usage: nextUsage });
}
