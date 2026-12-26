'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV, BOTTOM_BAR, navItem } from '@/lib/nav';
import { Icon } from '@/lib/icons';
import { AccountMenu, CURRENT_USER, NotificationsMenu, RecordSearch, useCrmAlerts } from './HeaderMenus';
import { useDialog } from './useDialog';

type ToastType = 'success' | 'warning' | 'error' | 'info';

interface AddButtonState {
  label: string | null;
  onClick: (() => void) | null;
}

interface ShellContextValue {
  layout: 'desktop' | 'mobile';
  setAddButton: (label: string | null, onClick?: (() => void) | null) => void;
  /** The line under "Estate Admin" in the phone header, for example "6 leads, 1 hot". */
  setHeaderLine: (line: string) => void;
  showToast: (message: string, type?: ToastType) => void;
}

const ShellContext = createContext<ShellContextValue>({
  layout: 'desktop',
  setAddButton: () => {},
  setHeaderLine: () => {},
  showToast: () => {},
});

export const useShell = () => useContext(ShellContext);

const TOAST_ICON: Record<ToastType, string> = { success: 'checkCircle', info: 'info', warning: 'alertCircle', error: 'alertCircle' };

const MORE_GROUPS = NAV.map((g) => ({ ...g, items: g.items.filter((i) => !BOTTOM_BAR.includes(i.key)) })).filter((g) => g.items.length > 0);

function MoreSheet({ open, activeKey, onClose }: { open: boolean; activeKey: string; onClose: () => void }) {
  const ref = useDialog(open, onClose);
  if (!open) return null;
  return (
    <div
      className="asg-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className="asg-sheet more-sheet" role="dialog" aria-modal="true" aria-label="More pages">
        <div className="filter-handle" aria-hidden="true" />
        <header className="asg-header">
          <h3>More</h3>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </header>
        <nav className="more-body" aria-label="More pages">
          {MORE_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="more-group-title">{g.title}</p>
              <div className="more-links">
                {g.items.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`more-link ${activeKey === item.key ? 'active' : ''}`}
                    aria-current={activeKey === item.key ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <Icon name={item.icon} size={20} />
                    <span>{item.label}</span>
                    {item.kind === 'soon' && <span className="nav-soon">Soon</span>}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/leads';
  const [layout, setLayout] = useState<'desktop' | 'mobile'>('desktop');
  const [addBtn, setAddBtn] = useState<AddButtonState>({ label: null, onClick: null });
  const [headerLine, setHeaderLine] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string; type: ToastType } | null>(null);
  const toastId = useRef(0);
  const { alerts, newLeads } = useCrmAlerts();

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 699px)');
    const touch = window.matchMedia('(pointer: coarse)');
    const update = () => {
      const next = narrow.matches || (touch.matches && Math.min(window.screen.width, window.screen.height) < 500) ? 'mobile' : 'desktop';
      document.documentElement.dataset.layout = next;
      setLayout(next);
    };
    update();
    narrow.addEventListener('change', update);
    touch.addEventListener('change', update);
    window.addEventListener('resize', update);
    return () => {
      narrow.removeEventListener('change', update);
      touch.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Below 1100px the sidebar is an icon rail. The brand button opens it over the page.
  useEffect(() => setRailOpen(false), [pathname]);
  useEffect(() => {
    if (!railOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRailOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [railOpen]);

  const setAddButton = useCallback((label: string | null, onClick?: (() => void) | null) => {
    setAddBtn({ label, onClick: onClick || null });
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++toastId.current;
    setToast({ id, message, type });
    setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), 3200);
  }, []);

  const activeItem = useMemo(() => {
    const seg = pathname.replace(/^\//, '').split('/')[0] || 'leads';
    return navItem(seg === 'team' ? 'staff' : seg);
  }, [pathname]);
  const activeKey = activeItem?.key || '';

  const ctxValue = useMemo(() => ({ layout, setAddButton, setHeaderLine, showToast }), [layout, setAddButton, showToast]);
  const onSignedOut = useCallback(() => {
    showToast('Signed out of Sequences.');
    // The Sequences page keeps its own session state, so load it again to show the sign-in form.
    if (window.location.pathname === '/sequences') window.location.reload();
  }, [showToast]);

  return (
    <ShellContext.Provider value={ctxValue}>
      {layout === 'desktop' ? (
        <div
          className={`desktop-layout ${railOpen ? 'rail-open' : ''}`}
          onClick={(e) => {
            if (railOpen && !(e.target as HTMLElement).closest('.desktop-sidebar')) setRailOpen(false);
          }}
        >
          <a className="skip-link" href="#desktop-page-host">
            Skip to content
          </a>
          <aside className={`desktop-sidebar ${railOpen ? 'rail-open' : ''}`}>
            <div className="sidebar-brand">
              <span className="brand-icon-box brand-mark">
                <Icon name="building" size={22} stroke={2.2} />
              </span>
              <button
                type="button"
                className="brand-icon-box brand-rail-toggle"
                aria-label={railOpen ? 'Close navigation' : 'Open navigation'}
                aria-expanded={railOpen}
                onClick={() => setRailOpen((o) => !o)}
              >
                <Icon name="building" size={22} stroke={2.2} />
              </button>
              <div className="brand-text-col">
                <h2>Estate Admin</h2>
                <p>Real Estate CRM</p>
              </div>
            </div>

            <nav className="sidebar-nav" aria-label="Main navigation">
              {NAV.map((group) => (
                <React.Fragment key={group.title}>
                  <span className="nav-section-title">{group.title}</span>
                  {group.items.map((item) => {
                    const active = activeKey === item.key;
                    const badge = item.key === 'leads' && newLeads > 0 ? newLeads : 0;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        className={`sidebar-nav-item ${active ? 'active' : ''}`}
                        id={`nav-${item.key}`}
                        data-nav={item.key}
                        title={item.label}
                        aria-label={badge ? `${item.label}, ${badge} new` : item.kind === 'soon' ? `${item.label}, not available yet` : item.label}
                        aria-current={active ? 'page' : undefined}
                      >
                        <span className="nav-left">
                          <Icon name={item.icon} size={20} stroke={2} />
                          <span>{item.label}</span>
                        </span>
                        {badge > 0 && (
                          <span className="sidebar-badge" id={item.badgeId}>
                            {badge} new
                          </span>
                        )}
                        {item.kind === 'soon' && <span className="nav-soon">Soon</span>}
                      </Link>
                    );
                  })}
                </React.Fragment>
              ))}
            </nav>

            <div className="sidebar-profile-box">
              <div className="profile-user-left">
                <AccountMenu placement="above" onSignedOut={onSignedOut} />
                <div>
                  <h4>{CURRENT_USER.name}</h4>
                  <p>{CURRENT_USER.role}</p>
                </div>
              </div>
            </div>
          </aside>

          <main className="desktop-main">
            <header className="desktop-top-header">
              <RecordSearch />
              <div className="desktop-header-actions">
                {addBtn.label && (
                  <button type="button" className="ui-add-btn" onClick={() => addBtn.onClick?.()}>
                    <Icon name="plus" size={16} stroke={2.5} />
                    <span>{addBtn.label}</span>
                  </button>
                )}
                <NotificationsMenu alerts={alerts} />
              </div>
            </header>

            <div className="desktop-body">
              <div className="desktop-content-col page-mode">
                <div id="desktop-page-host" data-page={activeKey} tabIndex={-1}>
                  {children}
                </div>
              </div>
            </div>
          </main>
        </div>
      ) : (
        <div className="phone-device page-mode">
          <header className="mobile-app-header">
            <div className="app-brand-left">
              <span className="brand-icon-box">
                <Icon name="building" size={22} stroke={2.2} />
              </span>
              <div className="brand-text-col">
                <h1>{activeItem?.label || 'Estate Admin'}</h1>
                <p>{headerLine || 'Estate Admin'}</p>
              </div>
            </div>
            <div className="app-header-right">
              <NotificationsMenu alerts={alerts} mobile />
              <AccountMenu placement="below" onSignedOut={onSignedOut} />
            </div>
          </header>

          <main id="mobile-page-host" data-page={activeKey}>
            {children}
          </main>

          {addBtn.label && (
            <button type="button" className="ui-add-btn ui-add-fab" aria-label={addBtn.label} onClick={() => addBtn.onClick?.()}>
              <Icon name="plus" size={18} stroke={2.5} />
              <span>Add</span>
            </button>
          )}

          <nav className="mobile-bottom-nav" aria-label="Main navigation">
            {BOTTOM_BAR.map((key) => {
              const item = navItem(key);
              if (!item) return null;
              const active = activeKey === item.key;
              return (
                <Link key={item.key} href={item.href} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                  <Icon name={item.icon} size={20} />
                  {item.label}
                </Link>
              );
            })}
            {/* "More" is lit when the open page is one of the pages inside it. */}
            <button
              type="button"
              className={`nav-item ${activeKey && !BOTTOM_BAR.includes(activeKey) ? 'active' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(true)}
            >
              <Icon name="menu" size={20} />
              More
            </button>
          </nav>

          <MoreSheet open={moreOpen} activeKey={activeKey} onClose={() => setMoreOpen(false)} />
        </div>
      )}

      <div className="toast-container" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <Icon name={TOAST_ICON[toast.type]} size={18} />
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </ShellContext.Provider>
  );
}
