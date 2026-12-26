import crypto from 'crypto';
import { cookies } from 'next/headers';

export interface SessionUser {
  accountId: string;
  email: string;
  name: string;
  accessToken?: string;
}

const COOKIE_NAME = 'estate_crm_session';

function getSecret(kind: 'session' | 'unsub'): string {
  if (kind === 'unsub') {
    return process.env.UNSUBSCRIBE_SECRET || process.env.SESSION_SECRET || 'dev-only-unsub-secret-change-in-prod';
  }
  return process.env.SESSION_SECRET || 'dev-only-session-secret-change-in-prod';
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function unb64url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(user: SessionUser): string {
  const payload = b64url(JSON.stringify({ ...user, iat: Date.now() }));
  const sig = crypto.createHmac('sha256', getSecret('session')).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getSecret('session')).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(unb64url(payload));
    if (!parsed?.accountId || !parsed?.email) return null;
    return {
      accountId: String(parsed.accountId),
      email: String(parsed.email),
      name: String(parsed.name || parsed.email.split('@')[0]),
      accessToken: parsed.accessToken ? String(parsed.accessToken) : undefined,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  const token = signSessionToken(user);
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export function signUnsubscribeToken(accountId: string, email: string): string {
  const payload = b64url(JSON.stringify({ accountId, email: email.toLowerCase().trim() }));
  const sig = crypto.createHmac('sha256', getSecret('unsub')).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): { accountId: string; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', getSecret('unsub')).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(unb64url(payload));
    if (!parsed?.accountId || !parsed?.email) return null;
    return { accountId: String(parsed.accountId), email: String(parsed.email).toLowerCase().trim() };
  } catch {
    return null;
  }
}

export async function authenticateWithSupabaseOrLocal(
  email: string,
  password: string,
  mode: 'login' | 'signup'
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password || password.length < 6) {
    return { ok: false, error: 'Valid email and password (min 6 characters) are required.' };
  }

  const supaUrl = process.env.SUPABASE_URL;
  const supaAnon = process.env.SUPABASE_ANON_KEY;

  if (supaUrl && supaAnon) {
    const endpoint =
      mode === 'signup'
        ? `${supaUrl}/auth/v1/signup`
        : `${supaUrl}/auth/v1/token?grant_type=password`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supaAnon,
      },
      body: JSON.stringify({ email: cleanEmail, password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.msg || data?.error_description || data?.error || 'Authentication failed.' };
    }
    const uid = data?.user?.id;
    if (!uid) {
      return { ok: false, error: 'Check your email to confirm your account before signing in.' };
    }
    return {
      ok: true,
      user: {
        accountId: uid,
        email: cleanEmail,
        name: data?.user?.user_metadata?.name || cleanEmail.split('@')[0],
        accessToken: data?.access_token,
      },
    };
  }

  // Local dev fallback when SUPABASE_URL / SUPABASE_ANON_KEY are not configured yet
  const accountId = `acct_${crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 12)}`;
  return {
    ok: true,
    user: {
      accountId,
      email: cleanEmail,
      name: cleanEmail.split('@')[0],
    },
  };
}
