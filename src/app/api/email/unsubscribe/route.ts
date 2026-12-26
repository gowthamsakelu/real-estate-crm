import { NextRequest, NextResponse } from 'next/server';
import { verifyUnsubscribeToken } from '@/lib/server/auth';
import { recordUnsubscribe } from '@/lib/server/addon-store';

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') || '';
  const parsed = verifyUnsubscribeToken(token);
  if (!parsed) {
    return new NextResponse(
      '<html><body style="font-family:sans-serif;padding:40px;text-align:center;"><h2>Invalid unsubscribe link</h2><p>This link is expired or invalid.</p></body></html>',
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  await recordUnsubscribe(parsed.accountId, parsed.email);

  return new NextResponse(
    `<html><body style="font-family:sans-serif;padding:48px;text-align:center;color:#0F172A;"><h2>You have been unsubscribed</h2><p>${parsed.email} will no longer receive automated property sequence emails.</p></body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
