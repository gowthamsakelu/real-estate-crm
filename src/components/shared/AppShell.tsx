'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV, BOTTOM_BAR, navItem } from '@/lib/nav';
import { Icon } from '@/lib/icons';

interface AddButtonState {
  label: string | null;
  onClick: (() => void) | null;
}

interface ShellContextValue {
  layout: 'desktop' | 'mobile';
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  setAddButton: (label: string | null, onClick?: (() => void) | null) => void;
  showToast: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

const ShellContext = createContext<ShellContextValue>({
  layout: 'desktop',
  globalSearch: '',
  setGlobalSearch: () => {},
  setAddButton: () => {},
  showToast: () => {},
});

export const useShell = () => useContext(ShellContext);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/leads';
  const [layout, setLayout] = useState<'desktop' | 'mobile'>('desktop');
  const [globalSearch, setGlobalSearch] = useState('');
  const [addBtn, setAddBtn] = useState<AddButtonState>({ label: null, onClick: null });
  const [moreOpen, setMoreOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ message: string; type: string } | null>(null);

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

  const setAddButton = useCallback((label: string | null, onClick?: (() => void) | null) => {
    setAddBtn({ label, onClick: onClick || null });
  }, []);

  const showToast = useCallback((message: string, type = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => {
      setToastMsg((cur) => (cur?.message === message ? null : cur));
    }, 3200);
  }, []);

  const activeItem = useMemo(() => {
    const seg = pathname.replace(/^\//, '').split('/')[0] || 'leads';
    return navItem(seg) || navItem('leads')!;
  }, [pathname]);

  const ctxValue = useMemo(
    () => ({ layout, globalSearch, setGlobalSearch, setAddButton, showToast }),
    [layout, globalSearch, setAddButton, showToast]
  );

  const moreGroups = useMemo(
    () =>
      NAV.map((g) => ({ ...g, items: g.items.filter((i) => !BOTTOM_BAR.includes(i.key)) })).filter((g) => g.items.length > 0),
    []
  );

  return (
    <ShellContext.Provider value={ctxValue}>
      {layout === 'desktop' ? (
        <div className="desktop-layout">
          <aside className="desktop-sidebar">
            <div className="sidebar-brand">
              <div className="brand-icon-box">
                <Icon name="building" size={24} stroke={2.2} />
              </div>
              <div className="brand-text-col">
                <h2>Estate Admin</h2>
                <p>Real Estate CRM</p>
              </div>
            </div>

            <nav className="sidebar-nav" aria-label="Main navigation" style={{ overflowY: 'auto', minHeight: 0 }}>
              {NAV.map((group) => (
                <React.Fragment key={group.title}>
                  <span className="nav-section-title">{group.title}</span>
                  {group.items.map((item) => {
                    const active = activeItem.key === item.key;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        className={`sidebar-nav-item ${active ? 'active' : ''}`}
                        id={`nav-${item.key}`}
                        data-nav={item.key}
                        aria-current={active ? 'page' : undefined}
                      >
                        <div className="nav-left">
                          <Icon name={item.icon} size={20} stroke={2} />
                          <span>{item.label}</span>
                        </div>
                        {item.key === 'leads' && (
                          <span className="sidebar-badge" id={item.badgeId}>
                            6
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </React.Fragment>
              ))}
            </nav>

            <div className="sidebar-profile-box">
              <div className="profile-user-left">
                <button type="button" className="ks-avatar-badge" aria-label="Account">
                  AK
                </button>
                <div>
                  <h4>Aarav Kulkarni</h4>
                  <p>Sales Head</p>
                </div>
              </div>
            </div>
          </aside>

          <main className="desktop-main">
            <header className="desktop-top-header">
              <div className="desktop-search-wrapper">
                <Icon name="search" size={18} />
                <input
                  type="text"
                  id="desktop-search-input"
                  placeholder="Search by lead ID, name, location, or phone..."
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                />
                {globalSearch && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setGlobalSearch('')}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 14, padding: '0 4px' }}
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="desktop-header-actions">
                {addBtn.label && (
                  <button type="button" className="ui-add-btn" onClick={() => addBtn.onClick?.()}>
                    <Icon name="plus" size={16} stroke={2.5} />
                    <span>{addBtn.label}</span>
                  </button>
                )}
                <div className="desktop-notification-wrapper" style={{ position: 'relative' }}>
                  <button type="button" className="icon-bell-btn" title="Notifications" aria-label="Notifications">
                    <Icon name="bell" size={22} />
                    <span className="bell-dot" />
                  </button>
                </div>
              </div>
            </header>

            <div className="desktop-body">
              <div className="desktop-content-col page-mode">
                <div id="desktop-page-host" data-page={activeItem.key}>
                  {children}
                </div>
              </div>
            </div>
          </main>
        </div>
      ) : (
        <div className="phone-device page-mode">
          <div id="mobile-page-host" data-page={activeItem.key} style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
            {children}
          </div>

          {addBtn.label && (
            <button type="button" className="ui-add-fab" aria-label={addBtn.label} onClick={() => addBtn.onClick?.()}>
              <Icon name="plus" size={22} stroke={2.5} />
            </button>
          )}

          <nav className="mobile-bottom-nav" aria-label="Bottom navigation">
            {BOTTOM_BAR.map((key) => {
              const item = navItem(key);
              if (!item) return null;
              const active = activeItem.key === item.key;
              return (
                <Link key={item.key} href={item.href} className={`nav-item ${active ? 'active' : ''}`}>
                  <Icon name={item.icon} size={20} />
                  {item.label}
                </Link>
              );
            })}
            <button type="button" className="nav-item" onClick={() => setMoreOpen(true)}>
              <Icon name="grid" size={20} />
              More
            </button>
          </nav>

          {moreOpen && (
            <div
              className="asg-overlay sheet-overlay open"
              onClick={(e) => {
                if (e.target === e.currentTarget) setMoreOpen(false);
              }}
            >
              <div className="asg-sheet more-sheet" role="dialog" aria-modal="true" aria-label="More pages">
                <div className="filter-handle" aria-hidden="true" />
                <header className="asg-header">
                  <h3>More</h3>
                  <button type="button" className="sheet-close-btn" aria-label="Close" onClick={() => setMoreOpen(false)}>
                    <Icon name="close" size={16} stroke={2.5} />
                  </button>
                </header>
                <div className="more-body">
                  {moreGroups.map((g) => (
                    <div key={g.title} className="more-group">
                      <p className="sp-section-title" style={{ marginBottom: 8 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#64748B' }}>{g.title}</span>
                      </p>
                      <div className="more-grid">
                        {g.items.map((item) => (
                          <Link
                            key={item.key}
                            href={item.href}
                            className={`more-tile ${activeItem.key === item.key ? 'active' : ''}`}
                            style={{ textDecoration: 'none' }}
                            onClick={() => setMoreOpen(false)}
                          >
                            <span className="more-ico">
                              <Icon name={item.icon} size={18} />
                            </span>
                            <span className="more-label">{item.label}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {toastMsg && (
        <div className="toast-container">
          <div className={`toast toast-${toastMsg.type}`} role="status" aria-live="polite">
            <Icon name="checkCircle" size={18} />
            <span>{toastMsg.message}</span>
          </div>
        </div>
      )}
    </ShellContext.Provider>
  );
}
