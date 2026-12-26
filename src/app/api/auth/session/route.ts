import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateWithSupabaseOrLocal,
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
} from '@/lib/server/auth';
import { getOrCreateAccountAddon } from '@/lib/server/addon-store';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  const account = await getOrCreateAccountAddon(user.accountId, user.email);
  return NextResponse.json({
    authenticated: true,
    user: { accountId: user.accountId, email: user.email, name: user.name },
    addonEnabled: account.addonEnabled,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || '');
  const password = String(body.password || '');
  const mode = body.mode === 'signup' ? 'signup' : 'login';

  const auth = await authenticateWithSupabaseOrLocal(email, password, mode);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: 400 });
  }

  await setSessionCookie(auth.user);
  const account = await getOrCreateAccountAddon(auth.user.accountId, auth.user.email);

  return NextResponse.json({
    authenticated: true,
    user: { accountId: auth.user.accountId, email: auth.user.email, name: auth.user.name },
    addonEnabled: account.addonEnabled,
  });
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ authenticated: false });
}
