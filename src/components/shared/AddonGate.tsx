'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/lib/icons';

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
  featureTitle = 'AI Emailer & Email Sequences',
  children,
}: {
  featureTitle?: string;
  children: (ctx: { status: AddonStatusPayload; reload: () => Promise<void> }) => React.ReactNode;
}) {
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
      <div className="details-section-card" style={{ padding: 24 }}>
        <div className="skel" style={{ height: 18, width: '40%', marginBottom: 12 }} />
        <div className="skel" style={{ height: 14, width: '70%', marginBottom: 8 }} />
        <div className="skel" style={{ height: 14, width: '55%' }} />
      </div>
    );
  }

  if (unauth) {
    return (
      <div className="details-section-card addon-gate-card">
        <div className="addon-lock-hero">
          <div className="addon-lock-badge">
            <Icon name="lock" size={20} />
          </div>
          <div>
            <h3>Sign in to access {featureTitle}</h3>
            <p>Server-side session required to protect API keys, sender credentials, and monthly usage quotas.</p>
          </div>
        </div>
        <form onSubmit={handleAuth} className="addon-auth-form">
          <div className="form-group">
            <label>Account Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourdomain.com"
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
            />
          </div>
          {authError && <p className="addon-error-text">{authError}</p>}
          <div className="addon-auth-actions">
            <button type="submit" className="btn-primary-desktop" disabled={busy}>
              {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
            <button
              type="button"
              className="btn-secondary-desktop"
              onClick={() => setAuthMode((m) => (m === 'login' ? 'signup' : 'login'))}
            >
              {authMode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (!status || !status.account.addonEnabled) {
    return (
      <div className="details-section-card addon-gate-card">
        <div className="addon-lock-hero">
          <div className="addon-lock-badge">
            <Icon name="lock" size={20} />
          </div>
          <div>
            <h3>{featureTitle} is a Premium Add-on</h3>
            <p>
              Unlock AI-drafted buyer emails grounded in your CRM inventory, multi-step Apollo-style follow-up sequences,
              background scheduling, and engagement tracking.
            </p>
          </div>
        </div>
        <ul className="ie-list cols" style={{ marginTop: 14 }}>
          <li>
            <span className="ie-ico check"><Icon name="check" size={12} stroke={3} /></span>
            <span>500 AI email drafts / month (tone, length, purpose)</span>
          </li>
          <li>
            <span className="ie-ico check"><Icon name="check" size={12} stroke={3} /></span>
            <span>3,000 sequence emails / month with daily caps</span>
          </li>
          <li>
            <span className="ie-ico check"><Icon name="check" size={12} stroke={3} /></span>
            <span>Auto-stop on reply, site visit booked, or unsubscribe</span>
          </li>
          <li>
            <span className="ie-ico check"><Icon name="check" size={12} stroke={3} /></span>
            <span>Open, click, reply, bounce & failure tracking</span>
          </li>
        </ul>
        <div className="addon-auth-actions" style={{ marginTop: 18 }}>
          <button type="button" className="btn-primary-desktop" onClick={handleActivateAddon} disabled={busy}>
            <Icon name="sparkles" size={15} />
            {busy ? 'Activating...' : 'Upgrade & Unlock Add-on'}
          </button>
        </div>
      </div>
    );
  }

  return <>{children({ status, reload })}</>;
}
