import { NextResponse } from 'next/server';
import { getSessionUser, type SessionUser } from './auth';
import { getOrCreateAccountAddon, type AccountAddon } from './addon-store';

export type GuardResult =
  | { ok: true; user: SessionUser; account: AccountAddon }
  | { ok: false; response: NextResponse };

export async function requireSession(): Promise<
  { ok: true; user: SessionUser; account: AccountAddon } | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required', code: 'UNAUTHENTICATED' }, { status: 401 }),
    };
  }
  const account = await getOrCreateAccountAddon(user.accountId, user.email);
  return { ok: true, user, account };
}

export async function requireAddonSession(): Promise<GuardResult> {
  const base = await requireSession();
  if (!base.ok) return base;
  if (!base.account.addonEnabled) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'AI Emailer & Sequences add-on is not enabled for this account.', code: 'ADDON_LOCKED' },
        { status: 403 }
      ),
    };
  }
  return base;
}
