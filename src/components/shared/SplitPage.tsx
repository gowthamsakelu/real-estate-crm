'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/lib/icons';
import { useShell } from './AppShell';
import { DropdownFilter, type DropdownOption } from './DropdownFilter';
import { DetailHeader, EmptyState } from './PageUi';
import { RowMenu, type RowMenuOption, type RowMenuTarget } from './RowMenu';
import { useDialog } from './useDialog';

export type { RowMenuOption } from './RowMenu';

export interface SplitTab<T> {
  key: string;
  label: string;
  test: (item: T) => boolean;
}

export interface QuickAction {
  label: string;
  icon: string;
  tone?: 'call' | 'msg' | 'fwd';
  disabled?: boolean;
  onClick: () => void;
}

export interface SplitDetailConfig {
  head: {
    avatar: React.ReactNode;
    title: string;
    pill?: React.ReactNode;
    subtitle?: string;
    chips?: { icon: string; text: string }[];
  };
  tabs: { key: string; label: string }[];
  body: (activeTab: string) => React.ReactNode;
  foot?: {
    primary?: { label: string; icon?: string; disabled?: boolean; onClick: () => void };
    /** Up to three actions. "More" is added after them when the page has a row menu. */
    quick?: QuickAction[];
  };
}

/** On phones the record opens as a sheet over the list and behaves like a dialog. */
export function DetailSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useDialog(open, onClose);
  return (
    <>
      <div className="sheet-backdrop sp-sheet-backdrop" onClick={onClose} />
      <div ref={ref} className={`sp-detail sp-detail-screen ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-drag-handle-bar">
          <div className="sheet-handle" />
        </div>
        {children}
      </div>
    </>
  );
}

export function SplitPage<T extends { id: string }>({
  pageKey,
  listTitle,
  pluralLabel,
  singularLabel,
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
  singularLabel: string;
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
  renderRow: (item: T) => { tile: string; name: string; pill?: React.ReactNode; sub?: string; meta?: string[] };
  renderDetail: (item: T) => SplitDetailConfig;
  onAdd?: () => void;
  onCallRow?: (item: T) => void;
  onWhatsAppRow?: (item: T) => void;
  onQuickNote?: (item: T, note: string) => void;
  rowMenu?: (item: T) => RowMenuOption[];
  onRowMenu?: (actionKey: string, item: T) => void;
}) {
  const { layout, setAddButton, setHeaderLine } = useShell();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlSelected = searchParams.get('selected');
  const urlTab = searchParams.get('tab');

  const [q, setQ] = useState('');
  const [activeTab, setActiveTab] = useState(tabs.some((t) => t.key === urlTab) ? urlTab! : tabs[0].key);
  const [filterVal, setFilterVal] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(urlSelected);
  const [detailTab, setDetailTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState<RowMenuTarget<T> | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const phone = layout === 'mobile';

  // The page passes a new function on every render. Keep the latest one without setting the button again each time.
  const onAddRef = useRef(onAdd);
  onAddRef.current = onAdd;
  useEffect(() => {
    setAddButton(addLabel || null, () => onAddRef.current?.());
    return () => setAddButton(null, null);
  }, [addLabel, setAddButton]);

  const headerLine = loading ? '' : subtitle(items);
  useEffect(() => {
    setHeaderLine(headerLine);
    return () => setHeaderLine('');
  }, [headerLine, setHeaderLine]);

  useEffect(() => {
    document.body.classList.toggle('sp-detail-open', phone && mobileOpen);
    return () => document.body.classList.remove('sp-detail-open');
  }, [phone, mobileOpen]);

  // Links from other pages: ?tab= opens a tab, ?selected= opens a record even when the current tab or filter hides it.
  useEffect(() => {
    if (urlTab && tabs.some((t) => t.key === urlTab)) setActiveTab(urlTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTab]);

  const handledSelection = useRef<string | null>(null);
  useEffect(() => {
    if (!urlSelected) {
      handledSelection.current = null;
      return;
    }
    if (handledSelection.current === urlSelected) return;
    const item = items.find((i) => i.id === urlSelected);
    if (!item) return;
    handledSelection.current = urlSelected;
    setSelectedId(urlSelected);
    setDetailTab('overview');
    setQ('');
    setFilterVal('');
    setActiveTab((cur) => (tabs.find((t) => t.key === cur)?.test(item) ? cur : (tabs.find((t) => t.test(item)) || tabs[0]).key));
    if (phone) setMobileOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSelected, items, phone]);

  const setUrlSelected = useCallback(
    (id: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (id) params.set('selected', id);
      else params.delete('selected');
      params.delete('tab');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = needle ? items.filter((i) => searchText(i).toLowerCase().includes(needle)) : items;
    if (filterTest && filterVal) rows = rows.filter((i) => filterTest(i, filterVal));
    return rows;
  }, [items, q, filterVal, filterTest, searchText]);

  const currentTab = tabs.find((t) => t.key === activeTab) || tabs[0];
  const visible = searched.filter(currentTab.test);
  const pendingUrlSelection = !!urlSelected && handledSelection.current !== urlSelected && items.some((i) => i.id === urlSelected);
  const selectedVisible = visible.some((i) => i.id === selectedId);

  // On desktop the pane always shows a record from the visible list.
  const firstVisibleId = visible[0]?.id;
  useEffect(() => {
    if (!phone && !pendingUrlSelection && firstVisibleId && !selectedVisible) setSelectedId(firstVisibleId);
  }, [phone, pendingUrlSelection, firstVisibleId, selectedVisible]);

  const selectedItem = phone
    ? items.find((i) => i.id === selectedId) || null
    : visible.find((i) => i.id === selectedId) || visible[0] || null;

  const selectItem = (id: string) => {
    handledSelection.current = id;
    setSelectedId(id);
    setDetailTab('overview');
    if (phone) setMobileOpen(true);
    setUrlSelected(id);
  };

  const closeSheet = () => {
    setMobileOpen(false);
    setUrlSelected(null);
  };

  // A deleted record cannot stay open in the phone sheet.
  useEffect(() => {
    if (phone && mobileOpen && !selectedItem) setMobileOpen(false);
  }, [phone, mobileOpen, selectedItem]);

  /** Arrow keys, Home and End move between rows. On desktop the pane follows. */
  const onListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!(e.target as HTMLElement).classList.contains('row-open')) return;
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('.row-open') || []);
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    const move: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 };
    if (!(e.key in move)) return;
    e.preventDefault();
    const next = Math.min(Math.max(move[e.key], 0), buttons.length - 1);
    buttons[next]?.focus();
    if (!phone && visible[next]) selectItem(visible[next].id);
  };

  const detail = selectedItem ? renderDetail(selectedItem) : null;
  const activeDetailTab = detail?.tabs.some((t) => t.key === detailTab) ? detailTab : detail?.tabs[0]?.key || 'overview';

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scrollers = Array.from(root.querySelectorAll<HTMLElement>('.tabs-scroller'));
    const syncFades = (el: HTMLElement) => {
      el.classList.toggle('fade-left', el.scrollLeft > 4);
      el.classList.toggle('fade-right', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    const onScroll = (e: Event) => syncFades(e.currentTarget as HTMLElement);
    const onResize = () => scrollers.forEach(syncFades);
    scrollers.forEach((el) => {
      syncFades(el);
      el.addEventListener('scroll', onScroll, { passive: true });
    });
    window.addEventListener('resize', onResize);
    return () => {
      scrollers.forEach((el) => el.removeEventListener('scroll', onScroll));
      window.removeEventListener('resize', onResize);
    };
  }, [phone, tabs.length, items.length]);

  const filters: DropdownOption[] = filterOptions ? [{ value: '', label: filterAllLabel }, ...filterOptions] : [];
  const openMenu = (item: T, anchor: HTMLElement) => setMenu((cur) => (cur?.anchor === anchor ? null : { item, anchor }));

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
            </div>
          ))}
        </div>
      );
    }
    if (!items.length) {
      return (
        <EmptyState
          icon="plus"
          title={`No ${pluralLabel.toLowerCase()} yet`}
          text={`Records you add will be listed here.`}
          action={addLabel && onAdd ? { label: addLabel, onClick: onAdd } : undefined}
        />
      );
    }
    if (!visible.length) {
      const filtered = !!(q || filterVal);
      return (
        <EmptyState
          icon="search"
          title={`No ${pluralLabel.toLowerCase()} here`}
          text={filtered ? 'Nothing matches this search and filter.' : `There is nothing in "${currentTab.label}" right now.`}
          action={
            filtered || activeTab !== tabs[0].key
              ? {
                  label: filtered ? 'Clear search and filter' : `Show ${tabs[0].label.toLowerCase()}`,
                  onClick: () => {
                    setQ('');
                    setFilterVal('');
                    if (!filtered) setActiveTab(tabs[0].key);
                  },
                }
              : undefined
          }
        />
      );
    }
    return visible.map((item) => {
      const r = renderRow(item);
      const active = !phone && selectedItem?.id === item.id;
      const hasMenu = !!rowMenu?.(item).length;
      return (
        <article key={item.id} className={`booking-card list-row-card ${onQuickNote ? 'is-inquiry' : ''} sp-row ${active ? 'active' : ''}`}>
          <div className="row-lead-col">
            <div className="row-avatar" aria-hidden="true">
              {r.tile}
            </div>
          </div>
          <div className="card-info-col">
            <div className="row-name-line">
              <h3 className="card-title">
                {/* The button covers the whole row (::after), so the row is one large target with a real name. */}
                <button type="button" className="row-open" aria-current={active || undefined} onClick={() => selectItem(item.id)}>
                  {r.name}
                </button>
              </h3>
              {r.pill}
            </div>
            {r.sub && <p className="row-trip">{r.sub}</p>}
            {r.meta && (
              <div className="card-meta-row">
                {r.meta.filter(Boolean).map((text) => (
                  <span key={text}>{text}</span>
                ))}
              </div>
            )}
          </div>
          {(hasMenu || onCallRow || onWhatsAppRow || onQuickNote) && (
            <div className="card-right-col">
              <div className="card-action-btns-row">
                {onCallRow && (
                  <button type="button" className="card-circle-action-btn btn-action-call" aria-label={`Call ${r.name}`} onClick={() => onCallRow(item)}>
                    <Icon name="phone" size={15} />
                  </button>
                )}
                {onWhatsAppRow && (
                  <button type="button" className="card-circle-action-btn btn-action-whatsapp" aria-label={`WhatsApp ${r.name}`} onClick={() => onWhatsAppRow(item)}>
                    <Icon name="whatsapp" size={15} />
                  </button>
                )}
                {hasMenu && (
                  <button
                    type="button"
                    className="card-circle-action-btn btn-action-more"
                    aria-label={`More actions for ${r.name}`}
                    aria-haspopup="menu"
                    onClick={(e) => openMenu(item, e.currentTarget)}
                  >
                    <Icon name="more" size={15} />
                  </button>
                )}
              </div>
              {onQuickNote && (
                <form
                  className="quick-note"
                  autoComplete="off"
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
                    placeholder="Add note"
                    aria-label={`Quick note for ${r.name}`}
                    value={noteDrafts[item.id] || ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button type="submit" className="quick-note-send" aria-label={`Save note for ${r.name}`} disabled={!(noteDrafts[item.id] || '').trim()}>
                    <Icon name="send" size={15} />
                  </button>
                </form>
              )}
            </div>
          )}
        </article>
      );
    });
  };

  const renderDetailContent = () => {
    if (!detail || !selectedItem) {
      if (loading) return null;
      return (
        <EmptyState
          title={`No ${singularLabel.toLowerCase()} selected`}
          text={items.length ? 'Change the tab, search or filter to see records.' : `Add a ${singularLabel.toLowerCase()} to see its details here.`}
        />
      );
    }
    const quick = detail.foot?.quick || [];
    const hasMenu = !!rowMenu?.(selectedItem).length;
    return (
      <>
        <div className={phone ? 'sp-detail-head' : 'desktop-drawer-header-box sp-detail-head'}>
          <DetailHeader {...detail.head} onClose={phone ? closeSheet : undefined} />
        </div>
        {detail.tabs.length > 1 && (
          <div className={`sheet-tabs-nav ${phone ? '' : 'desktop-tabs-nav'} sp-detail-tabs scroll-row`} role="tablist" aria-label={`${singularLabel} sections`}>
            {detail.tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeDetailTab === t.key}
                className={`sheet-tab-btn ${activeDetailTab === t.key ? 'active' : ''}`}
                onClick={(e) => {
                  setDetailTab(t.key);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className={`sheet-body-scroll ${phone ? '' : 'desktop-body-scroll'} sp-detail-body`}>
          <div key={`${selectedItem.id}-${activeDetailTab}`} className="sp-content list-fade">
            {detail.body(activeDetailTab)}
          </div>
        </div>
        {detail.foot && (
          <div className={`sheet-sticky-footer sp-detail-foot ${phone ? '' : 'desktop-drawer-footer'}`}>
            {detail.foot.primary && (
              <button type="button" className="btn-confirm-booking" disabled={detail.foot.primary.disabled} onClick={detail.foot.primary.onClick}>
                {detail.foot.primary.icon && <Icon name={detail.foot.primary.icon} size={16} stroke={2.4} />}
                {detail.foot.primary.label}
              </button>
            )}
            {(quick.length > 0 || hasMenu) && (
              <div className="sheet-quick-actions-grid sp-quick" style={{ ['--sp-cols' as string]: quick.length + (hasMenu ? 1 : 0) }}>
                {quick.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    className={`quick-action-col-btn btn-act-${action.tone || 'fwd'}`}
                    disabled={action.disabled}
                    onClick={action.onClick}
                  >
                    <Icon name={action.icon} size={18} stroke={2.2} />
                    <span>{action.label}</span>
                  </button>
                ))}
                {hasMenu && (
                  <button
                    type="button"
                    className="quick-action-col-btn btn-act-more"
                    aria-haspopup="menu"
                    onClick={(e) => openMenu(selectedItem, e.currentTarget)}
                  >
                    <Icon name="more" size={18} stroke={2.2} />
                    <span>More</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </>
    );
  };

  const searchInput = (
    <>
      <Icon name="search" size={phone ? 16 : 15} />
      <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label={`Search ${pluralLabel.toLowerCase()}`} />
      {q && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQ('')}>
          <Icon name="close" size={13} stroke={2.5} />
        </button>
      )}
    </>
  );

  const filterControl = filters.length > 0 && (
    <span id={`${pageKey}-filter-slot`}>
      <DropdownFilter options={filters} value={filterVal} onChange={setFilterVal} compact={!phone} ariaLabel={`Filter ${pluralLabel.toLowerCase()}`} />
    </span>
  );

  const tabButtons = tabs.map((t) => {
    const on = t.key === activeTab;
    const count = searched.filter(t.test).length;
    return (
      <button
        key={t.key}
        type="button"
        role="tab"
        aria-selected={on}
        className={`${phone ? 'tab-pill' : 'compact-tab-btn'} ${on ? 'active' : ''}`}
        onClick={(e) => {
          setActiveTab(t.key);
          e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }}
      >
        {t.label} {phone ? <span className="pill-badge">{count}</span> : <span className="tab-count">{count}</span>}
      </button>
    );
  });

  return (
    <>
      {phone ? (
        <section ref={rootRef} className="sp sp-phone" data-sp={pageKey} aria-label={pluralLabel}>
          <div className="mobile-search-row">
            <div className="search-input-wrapper">{searchInput}</div>
            {filterControl}
          </div>
          <div className="sp-tabs">
            <div className="category-filter-tabs tabs-scroller scroll-row" role="tablist" aria-label={`${pluralLabel} by status`}>
              {tabButtons}
            </div>
          </div>
          <div ref={listRef} className="bookings-cards-list row-list sp-list" onKeyDown={onListKeyDown}>
            {renderRows()}
          </div>
          <DetailSheet open={mobileOpen} title={detail?.head.title || singularLabel} onClose={closeSheet}>
            {renderDetailContent()}
          </DetailSheet>
        </section>
      ) : (
        <section ref={rootRef} className="sp sp-desk desktop-workspace-split has-open-detail" data-sp={pageKey} aria-label={pluralLabel}>
          <div className="desktop-table-container">
            <div className="desktop-compact-list-view">
              <div className="compact-list-header">
                {listTitle && (
                  <div className="compact-header-title-row">
                    <h1 className="compact-header-title">{listTitle}</h1>
                  </div>
                )}
                <div className="compact-header-top">
                  <div className="compact-search-bar">{searchInput}</div>
                  {filterControl}
                </div>
                <div className="sp-tabs">
                  <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist" aria-label={`${pluralLabel} by status`}>
                    {tabButtons}
                  </div>
                </div>
              </div>
              <div ref={listRef} className="compact-list-items row-list sp-list" onKeyDown={onListKeyDown}>
                {renderRows()}
              </div>
            </div>
          </div>
          <aside className={`desktop-details-drawer open sp-detail ${!selectedItem ? 'is-empty' : ''}`} aria-label={detail ? `${singularLabel}: ${detail.head.title}` : singularLabel}>
            {selectedItem ? renderDetailContent() : <div className="sp-detail-body">{renderDetailContent()}</div>}
          </aside>
        </section>
      )}

      {menu && rowMenu && (
        <RowMenu anchor={menu.anchor} options={rowMenu(menu.item)} onClose={() => setMenu(null)} onSelect={(key) => onRowMenu?.(key, menu.item)} />
      )}
    </>
  );
}
