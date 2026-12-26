import { NextRequest, NextResponse } from 'next/server';
import { stopEnrollmentsByEvent, updateLogByProviderMessageId } from '@/lib/server/addon-store';

export async function POST(req: NextRequest) {
  const payload = await req.json().catch(() => ({}));
  const type = String(payload?.type || '');
  const data = payload?.data || {};
  const emailId = String(data?.email_id || '');
  const toEmail = Array.isArray(data?.to) ? String(data.to[0] || '') : String(data?.to || '');
  const accountId = String(data?.tags?.account_id || '');
  const now = new Date().toISOString();

  if (!emailId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (type === 'email.opened') {
    await updateLogByProviderMessageId(emailId, { status: 'opened', openedAt: now });
  } else if (type === 'email.clicked') {
    await updateLogByProviderMessageId(emailId, { status: 'clicked', clickedAt: now });
  } else if (type === 'email.bounced' || type === 'email.complained') {
    await updateLogByProviderMessageId(emailId, { status: 'bounced', errorMessage: type });
    if (accountId && toEmail) {
      await stopEnrollmentsByEvent(accountId, { email: toEmail, providerMessageId: emailId }, 'bounced', 'Email bounced');
    }
  } else if (type === 'email.replied') {
    await updateLogByProviderMessageId(emailId, { status: 'replied', repliedAt: now });
    if (accountId && toEmail) {
      await stopEnrollmentsByEvent(accountId, { email: toEmail, providerMessageId: emailId }, 'replied', 'Lead replied');
    }
  } else if (type === 'email.delivery_delayed' || type === 'email.failed') {
    await updateLogByProviderMessageId(emailId, { status: 'failed', errorMessage: type });
  }

  return NextResponse.json({ ok: true });
}
