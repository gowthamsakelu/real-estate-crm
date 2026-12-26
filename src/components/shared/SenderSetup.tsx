'use client';

import React, { useId, useState } from 'react';

/** Asks for the address emails are sent from. Shown until the account has one. */
export function SenderSetup({ onSaved }: { onSaved: () => void | Promise<void> }) {
  const id = useId();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const senderEmail = value.trim();
    if (!/^\S+@\S+\.\S+$/.test(senderEmail)) {
      setError('Enter a full email address.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/addon/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'The address could not be saved.');
        return;
      }
      await onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-group sender-setup">
      <label htmlFor={id}>Send emails from</label>
      <div className="sender-setup-row">
        <input
          id={id}
          type="email"
          value={value}
          placeholder="you@yourdomain.com"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
        />
        <button type="button" className="btn-secondary-desktop" disabled={busy || !value.trim()} onClick={save}>
          {busy ? 'Saving...' : 'Save sender'}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="addon-error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
