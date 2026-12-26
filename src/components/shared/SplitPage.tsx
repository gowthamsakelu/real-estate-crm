'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/lib/icons';
import { useShell } from './AppShell';
import { DropdownFilter, type DropdownOption } from './DropdownFilter';
import { DetailHeader } from './PageUi';

export interface SplitTab<T> {
  key: string;
  label: string;
  test: (item: T) => boolean;
}

export interface RowMenuOption {
  key: string;
  label: string;
  icon: string;
  danger?: boolean;
}

export interface SplitDetailConfig {
  head: {
    avatar: React.ReactNode;
    title: string;
    pill?: React.ReactNode;
    subtitle?: string;
    chips?: { icon?: string; text: string }[];
  };
  tabs: { key: string; label: string }[];
  body: (activeTab: string) => React.ReactNode;
  foot?: {
    primary?: { label: string; icon?: string; onClick: () => void };
    quick?: { label: string; icon: string; tone?: 'call' | 'msg' | 'fwd' | 'more'; disabled?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void }[];
  };
}

export function SplitPage<T extends { id: string }>({
  pageKey,
  listTitle,
  pluralLabel,
  addLabel,
  searchPlaceholder,
  subtitle,
  items,
  loading = false,
  tabs,
  filterOptions,
  filterAllLabel = 'All',
  filterTest,
  searchText,
  renderRow,
  renderDetail,
  onAdd,
  onCallRow,
  onWhatsAppRow,
  onQuickNote,
  rowMenu,
  onRowMenu,
}: {
  pageKey: string;
  listTitle?: string;
  pluralLabel: string;
  addLabel?: string;
  searchPlaceholder: string;
  subtitle: (items: T[]) => string;
  items: T[];
  loading?: boolean;
  tabs: SplitTab<T>[];
  filterOptions?: DropdownOption[];
  filterAllLabel?: string;
  filterTest?: (item: T, val: string) => boolean;
  searchText: (item: T) => string;
  renderRow: (item: T) => { tile: string; name: string; pill?: React.ReactNode; sub?: string; meta?: string };
  renderDetail: (item: T) => SplitDetailConfig;
  onAdd?: () => void;
  onCallRow?: (item: T) => void;
  onWhatsAppRow?: (item: T) => void;
  onQuickNote?: (item: T, note: string) => void;
  rowMenu?: (item: T) => RowMenuOption[];
  onRowMenu?: (actionKey: string, item: T) => void;
}) {
  const { layout, globalSearch, setAddButton } = useShell();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState('');
  const [activeTab, setActiveTab] = useState(tabs[0]?.key || 'all');
  const [filterVal, setFilterVal] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('selected'));
  const [detailTab, setDetailTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuState, setMenuState] = useState<{ item: T; top: number; left: number } | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const phone = layout === 'mobile';

  useEffect(() => {
    setAddButton(addLabel || null, onAdd || null);
    return () => setAddButton(null, null);
  }, [addLabel, onAdd, setAddButton]);

  useEffect(() => {
    document.body.classList.toggle('sp-detail-open', phone && mobileOpen);
    return () => document.body.classList.remove('sp-detail-open');
  }, [phone, mobileOpen]);

  useEffect(() => {
    const fromUrl = searchParams.get('selected');
    if (fromUrl) setSelectedId(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    if (!menuState) return;
    const close = () => setMenuState(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuState]);

  const searched = useMemo(() => {
    const needle = (q || globalSearch).trim().toLowerCase();
    let rows = needle ? items.filter((i) => searchText(i).toLowerCase().includes(needle)) : items;
    if (filterTest && filterVal) rows = rows.filter((i) => filterTest(i, filterVal));
    return rows;
  }, [items, q, globalSearch, filterVal, filterTest, searchText]);

  const currentTabDef = tabs.find((t) => t.key === activeTab) || tabs[0];
  const visible = useMemo(() => searched.filter(currentTabDef.test), [searched, currentTabDef]);

  useEffect(() => {
    if (!phone && visible.length && (!selectedId || !visible.some((i) => i.id === selectedId))) {
      setSelectedId(visible[0].id);
    }
  }, [phone, visible, selectedId]);

  const selectedItem = useMemo(() => items.find((i) => i.id === selectedId) || (!phone ? visible[0] || null : null), [items, selectedId, phone, visible]);

  const selectItem = (id: string) => {
    setSelectedId(id);
    setDetailTab('overview');
    if (phone) setMobileOpen(true);
    const params = new URLSearchParams(searchParams.toString());
    params.set('selected', id);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== listRef.current || !visible.length) return;
    const idx = visible.findIndex((i) => i.id === selectedId);
    let next: T | null = null;
    if (e.key === 'Home') next = visible[0];
    else if (e.key === 'End') next = visible[visible.length - 1];
    else if (e.key === 'ArrowDown') next = visible[Math.min(idx + 1, visible.length - 1)];
    else if (e.key === 'ArrowUp') next = visible[Math.max(idx - 1, 0)];
    if (next) {
      e.preventDefault();
      selectItem(next.id);
    }
  };

  const detailCfg = selectedItem ? renderDetail(selectedItem) : null;
  const activeDTab = detailCfg?.tabs.some((t) => t.key === detailTab) ? detailTab : detailCfg?.tabs[0]?.key || 'overview';

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scrollers = Array.from(root.querySelectorAll<HTMLElement>('.tabs-scroller'));
    const syncFades = (el: HTMLElement) => {
      const canLeft = el.scrollLeft > 4;
      const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      el.classList.toggle('fade-left', canLeft);
      el.classList.toggle('fade-right', canRight);
    };
    const handlers = scrollers.map((el) => {
      syncFades(el);
      const onScroll = () => syncFades(el);
      el.addEventListener('scroll', onScroll, { passive: true });
      return { el, onScroll };
    });
    const onResize = () => scrollers.forEach(syncFades);
    window.addEventListener('resize', onResize);
    return () => {
      handlers.forEach(({ el, onScroll }) => el.removeEventListener('scroll', onScroll));
      window.removeEventListener('resize', onResize);
    };
  }, [phone, tabs.length, detailCfg?.tabs.length, selectedItem?.id]);

  const ddOptions: DropdownOption[] = filterOptions ? [{ value: '', label: filterAllLabel }, ...filterOptions] : [];

  const renderRows = () => {
    if (loading) {
      return (
        <div className="list-fade" aria-busy="true" aria-label={`Loading ${pluralLabel.toLowerCase()}`}>
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="skel-card">
              <div className="skel skel-avatar" />
              <div className="skel-lines">
                <div className="skel" style={{ width: '58%' }} />
                <div className="skel" style={{ width: '82%' }} />
                <div className="skel" style={{ width: '44%' }} />
              </div>
              <div className="skel-btns">
                <div className="skel" />
                <div className="skel" />
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (!visible.length) {
      return (
        <div className="state-box">
          <div className="state-box-ico">
            <Icon name="search" size={20} />
          </div>
          <h4>No {pluralLabel.toLowerCase()} match</h4>
          <p>Try clearing the search or switching tabs.</p>
        </div>
      );
    }
    return visible.map((item) => {
      const r = renderRow(item);
      const active = selectedItem?.id === item.id && !phone;
      const menuOpts = rowMenu?.(item) || [];
      return (
        <div
          key={item.id}
          role="option"
          aria-selected={active}
          tabIndex={0}
          className={`booking-card list-row-card ${onQuickNote ? 'is-inquiry' : ''} sp-row ${active ? 'active' : ''}`}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('.btn-action-more, .btn-action-call, .btn-action-whatsapp, .quick-note')) return;
            selectItem(item.id);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectItem(item.id);
            }
          }}
        >
          <div className="row-lead-col">
            <div className="row-avatar" aria-hidden="true">
              {r.tile}
            </div>
          </div>
          <div className="card-info-col">
            <div className="row-name-line">
              <h3 className="card-title">{r.name}</h3>
              {r.pill}
            </div>
            {r.sub && <p className="row-trip">{r.sub}</p>}
            {r.meta && (
              <div className="card-meta-row">
                <span>{r.meta}</span>
              </div>
            )}
          </div>
          {(menuOpts.length > 0 || onCallRow || onWhatsAppRow || onQuickNote) && (
            <div className="card-right-col">
              <div className="card-action-btns-row">
                {onCallRow && (
                  <button
                    type="button"
                    className="card-circle-action-btn btn-action-call"
                    aria-label={`Call ${r.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCallRow(item);
                    }}
                  >
                    <Icon name="phone" size={15} />
                  </button>
                )}
                {onWhatsAppRow && (
                  <button
                    type="button"
                    className="card-circle-action-btn btn-action-whatsapp"
                    aria-label={`WhatsApp ${r.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onWhatsAppRow(item);
                    }}
                  >
                    <Icon name="whatsapp" size={15} />
                  </button>
                )}
                {menuOpts.length > 0 && (
                  <button
                    type="button"
                    className="card-circle-action-btn btn-action-more"
                    aria-label={`More actions for ${r.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setMenuState({ item, top: rect.bottom + 6, left: Math.max(12, rect.right - 190) });
                    }}
                  >
                    <Icon name="more" size={15} />
                  </button>
                )}
              </div>
              {onQuickNote && (
                <form
                  className="quick-note"
                  autoComplete="off"
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = (noteDrafts[item.id] || '').trim();
                    if (!text) return;
                    onQuickNote(item, text);
                    setNoteDrafts((prev) => ({ ...prev, [item.id]: '' }));
                  }}
                >
                  <input
                    type="text"
                    maxLength={500}
                    placeholder="Type a quick note…"
                    aria-label={`Quick note for ${r.name}`}
                    value={noteDrafts[item.id] || ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button type="submit" className="quick-note-send" aria-label="Send note" disabled={!(noteDrafts[item.id] || '').trim()}>
                    <Icon name="send" size={15} />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  const renderDetailContent = () => {
    if (!detailCfg || !selectedItem) {
      return (
        <div className="state-box" style={{ margin: 'auto' }}>
          <div className="state-box-ico">
            <Icon name="info" size={20} />
          </div>
          <h4>Select a {pluralLabel.toLowerCase().slice(0, -1)}</h4>
          <p>Choose a record from the list to inspect its details and follow-ups.</p>
        </div>
      );
    }
    const quick = (detailCfg.foot?.quick || []).slice(0, 4);
    return (
      <>
        <div className={phone ? 'sp-detail-head' : 'desktop-drawer-header-box sp-detail-head'}>
          <DetailHeader
            avatar={detailCfg.head.avatar}
            title={detailCfg.head.title}
            pill={detailCfg.head.pill}
            subtitle={detailCfg.head.subtitle}
            chips={detailCfg.head.chips}
            onClose={phone ? () => setMobileOpen(false) : undefined}
          />
        </div>
        <div className={`sheet-tabs-nav ${phone ? '' : 'desktop-tabs-nav'} sp-detail-tabs scroll-row`} role="tablist">
          {detailCfg.tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={activeDTab === t.key}
              className={`sheet-tab-btn ${activeDTab === t.key ? 'active' : ''}`}
              onClick={() => setDetailTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className={`sheet-body-scroll ${phone ? '' : 'desktop-body-scroll'} sp-detail-body`}>
          <div key={`${selectedItem.id}-${activeDTab}`} className="sp-content list-fade">
            {detailCfg.body(activeDTab)}
          </div>
        </div>
        {detailCfg.foot && (
          <div className={`sheet-sticky-footer ${phone ? 'sp-detail-foot' : 'desktop-drawer-footer'}`}>
            {detailCfg.foot.primary && (
              <button type="button" className="btn-confirm-booking" onClick={detailCfg.foot.primary.onClick}>
                {detailCfg.foot.primary.icon && <Icon name={detailCfg.foot.primary.icon} size={16} stroke={2.4} />}
                {detailCfg.foot.primary.label}
              </button>
            )}
            {quick.length > 0 && (
              <div className="sheet-quick-actions-grid" style={phone ? { ['--sp-cols' as string]: quick.length } : undefined}>
                {quick.map((qItem, idx) => (
                  <button
                    key={qItem.label}
                    type="button"
                    className={`quick-action-col-btn btn-act-${qItem.tone || (['call', 'msg', 'fwd', 'more'] as const)[idx % 4]}`}
                    disabled={qItem.disabled}
                    title={qItem.label}
                    onClick={(e) => {
                      if (qItem.tone === 'more' && rowMenu) {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        setMenuState({ item: selectedItem, top: Math.max(12, rect.top - 220), left: Math.max(12, rect.right - 190) });
                        return;
                      }
                      qItem.onClick(e);
                    }}
                  >
                    <Icon name={qItem.icon} size={20} stroke={2.2} />
                    <span>{qItem.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <>
      {phone ? (
        <section ref={rootRef} className="sp sp-phone" data-sp={pageKey}>
          <div className="mobile-app-header">
            <div className="app-brand-left">
              <div className="brand-icon-box">
                <Icon name="building" size={24} stroke={2.2} />
              </div>
              <div className="brand-text-col">
                <h2>Estate Admin</h2>
                <p className="sp-header-line">{subtitle(items)}</p>
              </div>
            </div>
            <div className="app-header-right">
              <button type="button" className="ks-avatar-badge" title="Aarav Kulkarni" aria-label="Account">
                AK
              </button>
            </div>
          </div>

          <div className="mobile-search-row">
            <div className="search-input-wrapper">
              <Icon name="search" size={16} />
              <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
            </div>
            {ddOptions.length > 0 && (
              <span className="sp-filter-slot">
                <DropdownFilter options={ddOptions} value={filterVal} onChange={setFilterVal} ariaLabel="Filter" />
              </span>
            )}
          </div>

          <div className="sp-tabs">
            <div className="category-filter-tabs tabs-scroller scroll-row" role="tablist">
              {tabs.map((t) => {
                const on = t.key === activeTab;
                const count = searched.filter(t.test).length;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`tab-pill ${on ? 'active' : ''}`}
                    onClick={() => setActiveTab(t.key)}
                  >
                    {t.label} <span className="pill-badge">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div ref={listRef} className="bookings-cards-list row-list sp-list" role="listbox" tabIndex={0} aria-label={pluralLabel} onKeyDown={handleListKeyDown}>
            {renderRows()}
          </div>

          <div className="sheet-backdrop sp-sheet-backdrop" onClick={() => setMobileOpen(false)} />
          <div className={`sp-detail sp-detail-screen ${mobileOpen ? 'is-open' : ''}`} aria-live="polite">
            <div className="sheet-drag-handle-bar">
              <div className="sheet-handle" />
            </div>
            {renderDetailContent()}
          </div>
        </section>
      ) : (
        <section ref={rootRef} className="sp sp-desk desktop-workspace-split has-open-detail" data-sp={pageKey}>
          <div className="desktop-table-container">
            <div className="desktop-compact-list-view">
              <div className="compact-list-header">
                {listTitle && (
                  <div className="compact-header-title-row">
                    <h3 className="compact-header-title">{listTitle}</h3>
                  </div>
                )}
                <div className="compact-header-top">
                  <div className="compact-search-bar">
                    <Icon name="search" size={15} />
                    <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
                  </div>
                  {ddOptions.length > 0 && (
                    <span className="sp-filter-slot">
                      <DropdownFilter options={ddOptions} value={filterVal} onChange={setFilterVal} compact ariaLabel="Filter" />
                    </span>
                  )}
                </div>
                <div className="sp-tabs">
                  <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist">
                    {tabs.map((t) => {
                      const on = t.key === activeTab;
                      const count = searched.filter(t.test).length;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          role="tab"
                          aria-selected={on}
                          className={`compact-tab-btn ${on ? 'active' : ''}`}
                          onClick={() => setActiveTab(t.key)}
                        >
                          {t.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div ref={listRef} className="compact-list-items row-list sp-list" role="listbox" tabIndex={0} aria-label={pluralLabel} onKeyDown={handleListKeyDown}>
                {renderRows()}
              </div>
            </div>
          </div>
          <aside className={`desktop-details-drawer open sp-detail ${!selectedItem ? 'is-empty' : ''}`} aria-live="polite">
            {renderDetailContent()}
          </aside>
        </section>
      )}

      {menuState && rowMenu && (
        <div
          className="row-menu-dropdown row-floating-menu open"
          style={{ position: 'fixed', top: menuState.top, left: menuState.left, zIndex: 1200 }}
          onClick={(e) => e.stopPropagation()}
        >
          {rowMenu(menuState.item).map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="dropdown-item-btn"
              style={opt.danger ? { color: '#DC2626' } : undefined}
              onClick={() => {
                const target = menuState.item;
                setMenuState(null);
                onRowMenu?.(opt.key, target);
              }}
            >
              <Icon name={opt.icon} size={15} />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
