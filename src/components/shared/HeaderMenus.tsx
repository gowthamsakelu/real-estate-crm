'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/lib/icons';
import { readFollowUpItems } from '@/lib/followup-store';
import { initials, readLeads } from '@/lib/lead-store';
import { buildAlerts, type CrmAlert } from '@/lib/metrics';
import { readVisits } from '@/lib/site-visit-store';
import { searchRecords } from '@/lib/record-search';
import { useStoreVersion } from './useStoreVersion';

export const CURRENT_USER = { name: 'Aarav Kulkarni', role: 'Sales Head' };

/** Closes a popover on Escape (focus goes back to its button) or on a press outside it. */
function useDismiss(open: boolean, close: () => void) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeRef.current();
      wrapRef.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return wrapRef;
}

/** Live alerts and counts for the shell, recalculated whenever a record store changes. */
export function useCrmAlerts() {
  const version = useStoreVersion();
  return useMemo(() => {
    if (!version) return { alerts: [] as CrmAlert[], newLeads: 0 };
    const leads = readLeads();
    return {
      alerts: buildAlerts(leads, readVisits(), readFollowUpItems()),
      newLeads: leads.filter((l) => l.status === 'new').length,
    };
  }, [version]);
}

const READ_KEY = 'estate_crm_read_alerts_v1';

function loadRead(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const ALERT_TONE: Record<CrmAlert['kind'], string> = { overdue: 'red', due: 'blue', visit: 'green', lead: 'blue' };

export function NotificationsMenu({ alerts, mobile = false }: { alerts: CrmAlert[]; mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const wrapRef = useDismiss(open, () => setOpen(false));
  const panelId = useId();

  useEffect(() => setRead(loadRead()), []);

  const markRead = (ids: string[]) => {
    // Keep only alerts that still exist, so the saved list cannot grow forever.
    const current = new Set(alerts.map((a) => a.id));
    const next = [...new Set([...read, ...ids])].filter((id) => current.has(id));
    setRead(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      /* private mode: the read state lasts until reload */
    }
  };

  const unread = alerts.filter((a) => !read.includes(a.id));

  return (
    <div ref={wrapRef} className="shell-popover-wrap">
      <button
        type="button"
        className="icon-bell-btn"
        aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" size={20} />
        {unread.length > 0 && <span className="bell-dot" />}
      </button>
      <section
        id={panelId}
        className={`notifications-panel ${mobile ? 'mobile-notifications' : 'desktop-notifications-dropdown'}`}
        aria-label="Notifications"
        hidden={!open}
      >
        <header className="notifications-header">
          <h4>Notifications</h4>
          {unread.length > 0 && (
            <button type="button" className="notifications-mark-read-btn" onClick={() => markRead(alerts.map((a) => a.id))}>
              Mark all as read
            </button>
          )}
        </header>
        <div className="notifications-list">
          {alerts.length === 0 && <p className="shell-popover-empty">Nothing needs your attention right now.</p>}
          {alerts.map((a) => (
            <Link
              key={a.id}
              href={a.href}
              className={`notification-item ${read.includes(a.id) ? '' : 'unread'}`}
              onClick={() => {
                markRead([a.id]);
                setOpen(false);
              }}
            >
              <span className={`notif-icon-circle ${ALERT_TONE[a.kind]}`}>
                <Icon name={a.icon} size={16} />
              </span>
              <span className="notif-content">
                <span className="notif-text">
                  {a.title}
                  {a.kind === 'overdue' && <em className="notif-flag">Overdue</em>}
                </span>
                <span className="notif-time">{a.detail}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AccountMenu({ placement, onSignedOut }: { placement: 'above' | 'below'; onSignedOut: () => void }) {
  const [open, setOpen] = useState(false);
  const [sessionEmail, setSessionEmail] = useState('');
  const wrapRef = useDismiss(open, () => setOpen(false));
  const panelId = useId();

  // Only the Sequences add-on has a sign-in, so "Sign out" is offered only while that session exists.
  useEffect(() => {
    if (!open) return;
    let live = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => live && setSessionEmail(data?.authenticated ? String(data.user?.email || '') : ''))
      .catch(() => live && setSessionEmail(''));
    return () => {
      live = false;
    };
  }, [open]);

  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    setSessionEmail('');
    setOpen(false);
    onSignedOut();
  };

  return (
    <div ref={wrapRef} className="shell-popover-wrap">
      <button
        type="button"
        className="ks-avatar-badge"
        aria-label={`Account menu for ${CURRENT_USER.name}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {initials(CURRENT_USER.name)}
      </button>
      <div id={panelId} className={`shell-popover shell-popover-${placement}`} hidden={!open}>
        <div className="account-summary">
          <b>{CURRENT_USER.name}</b>
          <small>{CURRENT_USER.role}</small>
        </div>
        <Link href="/profile" className="dropdown-item-btn" onClick={() => setOpen(false)}>
          <Icon name="user" size={16} />
          <span>Profile</span>
        </Link>
        <Link href="/settings" className="dropdown-item-btn" onClick={() => setOpen(false)}>
          <Icon name="cog" size={16} />
          <span>Settings</span>
        </Link>
        {sessionEmail && (
          <>
            <button type="button" className="dropdown-item-btn account-signout" onClick={signOut}>
              <Icon name="logOut" size={16} />
              <span>Sign out of Sequences</span>
            </button>
            <p className="account-session">Signed in as {sessionEmail}</p>
          </>
        )}
      </div>
    </div>
  );
}

/** Finds any lead, deal, visit, property or project from every page. */
export function RecordSearch() {
  const router = useRouter();
  const version = useStoreVersion();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useDismiss(open, () => setOpen(false));
  const listId = useId();

  // `version` is a dependency because the stores are read inside searchRecords.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const groups = useMemo(() => searchRecords(query), [query, version]);
  const hits = groups.flatMap((g) => g.hits);
  const showPanel = open && query.trim().length >= 2;

  // "/" jumps to the search box, unless the person is typing somewhere else.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const go = (href: string) => {
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return;
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === 'Enter' && showPanel && hits[active]) {
      e.preventDefault();
      go(hits[active].href);
    }
  };

  return (
    <div ref={wrapRef} className="desktop-search-wrapper record-search">
      <Icon name="search" size={18} />
      <input
        ref={inputRef}
        type="text"
        id="desktop-search-input"
        role="combobox"
        aria-label="Search all records"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && hits[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Search leads, deals, visits, properties"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <button
          type="button"
          className="search-clear"
          aria-label="Clear search"
          onClick={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
        >
          <Icon name="close" size={14} stroke={2.5} />
        </button>
      ) : (
        <kbd className="search-hint" aria-hidden="true">
          /
        </kbd>
      )}
      <div id={listId} role="listbox" aria-label="Matching records" className="shell-popover record-results" hidden={!showPanel}>
        {showPanel && hits.length === 0 && <p className="shell-popover-empty">No records match &ldquo;{query.trim()}&rdquo;.</p>}
        {showPanel &&
          groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <p className="record-group-label" aria-hidden="true">
                {g.label}
              </p>
              {g.hits.map((h) => {
                const index = hits.indexOf(h);
                return (
                  <div
                    key={h.id}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    className="record-hit"
                    onPointerMove={() => setActive(index)}
                    onClick={() => go(h.href)}
                  >
                    <Icon name={g.icon} size={16} />
                    <span className="record-hit-text">
                      <b>{h.title}</b>
                      <small>{h.sub}</small>
                    </span>
                    <span className="record-hit-id">{h.id}</span>
                  </div>
                );
              })}
            </div>
          ))}
      </div>
    </div>
  );
}
