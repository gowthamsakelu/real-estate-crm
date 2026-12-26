'use client';

import React, { useCallback, useEffect, useId, useState } from 'react';
import { CheckList } from './PageUi';

export interface AddonStatusPayload {
  account: {
    accountId: string;
    email: string;
    addonEnabled: boolean;
    planTier: 'free' | 'pro';
    monthlyAiLimit: number;
    monthlyEmailLimit: number;
    dailyEmailLimit: number;
    senderName: string;
    senderEmail: string;
    senderVerified: boolean;
  };
  usage: {
    monthKey: string;
    aiDraftsUsed: number;
    emailsSent: number;
    todaySent: number;
  };
  capabilities: {
    supabaseConfigured: boolean;
    resendConfigured: boolean;
    aiConfigured: boolean;
  };
}

export function AddonGate({
  featureTitle = 'email sequences',
  heading: Heading = 'h2',
  children,
}: {
  featureTitle?: string;
  heading?: 'h1' | 'h2';
  children: (ctx: { status: AddonStatusPayload; reload: () => Promise<void> }) => React.ReactNode;
}) {
  const fieldId = useId();
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [status, setStatus] = useState<AddonStatusPayload | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/addon/status', { cache: 'no-store' });
      if (res.status === 401) {
        setUnauth(true);
        setStatus(null);
      } else if (res.ok) {
        const data = (await res.json()) as AddonStatusPayload;
        setUnauth(false);
        setStatus(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, mode: authMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not sign in.');
      } else {
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleActivateAddon = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/addon/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addonEnabled: true }),
      });
      if (res.ok) await reload();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="addon-gate" aria-busy="true" aria-label="Checking your access">
        <div className="skel" style={{ height: 18, width: '40%' }} />
        <div className="skel" style={{ height: 14, width: '70%' }} />
        <div className="skel" style={{ height: 14, width: '55%' }} />
      </div>
    );
  }

  if (unauth) {
    const signingIn = authMode === 'login';
    return (
      <div className="addon-gate">
        <Heading>{signingIn ? `Sign in to use ${featureTitle}` : 'Create an account'}</Heading>
        <p>Email sending has its own account, which holds your sender address and monthly limits.</p>
        <form onSubmit={handleAuth} className="addon-auth-form">
          <div className="form-group">
            <label htmlFor={`${fieldId}-email`}>Email</label>
            <input id={`${fieldId}-email`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourdomain.com" />
          </div>
          <div className="form-group">
            <label htmlFor={`${fieldId}-password`}>Password</label>
            <input
              id={`${fieldId}-password`}
              type="password"
              required
              minLength={6}
              autoComplete={signingIn ? 'current-password' : 'new-password'}
              aria-describedby={signingIn ? undefined : `${fieldId}-hint`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {!signingIn && (
              <small id={`${fieldId}-hint`} className="field-hint">
                At least 6 characters
              </small>
            )}
          </div>
          {authError && (
            <p className="addon-error-text" role="alert">
              {authError}
            </p>
          )}
          <button type="submit" className="btn-primary-desktop" disabled={busy}>
            {busy ? 'Please wait...' : signingIn ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="addon-switch">
          {signingIn ? 'No account yet?' : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => {
              setAuthMode(signingIn ? 'signup' : 'login');
              setAuthError('');
            }}
          >
            {signingIn ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="addon-gate">
        <Heading>{featureTitle} could not be loaded</Heading>
        <p>The server did not answer. Your other CRM records are not affected.</p>
        <button type="button" className="btn-secondary-desktop" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  if (!status.account.addonEnabled) {
    return (
      <div className="addon-gate">
        <Heading>Turn on {featureTitle}</Heading>
        <p>This add-on is off for {status.account.email}. It includes:</p>
        <CheckList
          items={[
            'AI email drafts written from the lead and matching properties',
            'Email sequences with a daily limit you set',
            'Sequences that stop on a reply, a booked site visit or an unsubscribe',
            'A log of opened, clicked, replied, bounced and failed emails',
          ]}
        />
        <button type="button" className="btn-primary-desktop" onClick={handleActivateAddon} disabled={busy}>
          {busy ? 'Turning on...' : 'Turn on add-on'}
        </button>
      </div>
    );
  }

  return <>{children({ status, reload })}</>;
}
