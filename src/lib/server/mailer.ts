import { signUnsubscribeToken } from './auth';
import type { AccountAddon } from './addon-store';

export interface SendEmailInput {
  account: AccountAddon;
  toEmail: string;
  subject: string;
  html: string;
  idempotencyKey: string;
  includeUnsubscribe?: boolean;
}

export type SendEmailResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; error: string; code: 'missing_key' | 'unverified_sender' | 'provider_error' };

export async function sendTransactionalEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      code: 'missing_key',
      error: 'RESEND_API_KEY is not configured on the server (.env.local).',
    };
  }
  if (!input.account.senderEmail || !input.account.senderVerified) {
    return {
      ok: false,
      code: 'unverified_sender',
      error: 'Verified sender email is required before sending.',
    };
  }

  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const unsubToken = signUnsubscribeToken(input.account.accountId, input.toEmail);
  const unsubUrl = `${appUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubToken)}`;

  const finalHtml =
    input.includeUnsubscribe !== false
      ? `${input.html}<hr style="border:none;border-top:1px solid #E2E8F0;margin:20px 0 12px;"/><p style="font-size:12px;color:#64748B;margin:0;">Sent via ${input.account.senderName}. <a href="${unsubUrl}" style="color:#2563EB;">Unsubscribe</a> from future property updates.</p>`
      : input.html;

  const fromHeader = `${input.account.senderName || 'Estate Admin'} <${input.account.senderEmail}>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': input.idempotencyKey,
    },
    body: JSON.stringify({
      from: fromHeader,
      to: [input.toEmail],
      subject: input.subject,
      html: finalHtml,
      headers: input.includeUnsubscribe !== false ? { 'List-Unsubscribe': `<${unsubUrl}>` } : undefined,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      code: 'provider_error',
      error: data?.message || data?.error || `Resend failed (${res.status})`,
    };
  }

  return { ok: true, providerMessageId: String(data?.id || '') };
}
