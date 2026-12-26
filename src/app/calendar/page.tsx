'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { DetailCard, DetailGrid, DetailHeader, EmptyState, OverviewCard, Pill, PillGroup, RecordList } from '@/components/shared/PageUi';
import { DetailSheet } from '@/components/shared/SplitPage';
import { useStoreVersion } from '@/components/shared/useStoreVersion';
import { callPhone, openWhatsApp } from '@/lib/contact';
import { DEAL_STAGE_MAP, readDeals, saveDeal, type DealItem } from '@/lib/deal-store';
import { readFollowUpItems, type FollowUpItem } from '@/lib/followup-store';
import { isoDate, shortDate, shortDateTime } from '@/lib/format';
import { Icon } from '@/lib/icons';
import { initials, moneyShort, plural } from '@/lib/lead-store';
import { INTEREST_PILL, readVisits, VISIT_STATUS_PILL, type SiteVisitItem } from '@/lib/site-visit-store';

type EventKind = 'site-visits' | 'follow-ups' | 'deals';

interface CalEvent {
  id: string;
  kind: EventKind;
  date: string;
  time: string;
  title: string;
  subtitle: string;
  person: string;
  phone: string;
  advisor: string;
  status: { kind: string; label: string };
  href: string;
  visit?: SiteVisitItem;
  followUp?: FollowUpItem;
  deal?: DealItem;
}

const GRID_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const KIND: Record<EventKind, { icon: string; iconBox: string }> = {
  'site-visits': { icon: 'pin', iconBox: 'item-icon-camera' },
  'follow-ups': { icon: 'clock', iconBox: 'item-icon-raft' },
  deals: { icon: 'briefcase', iconBox: 'item-icon-bed' },
};

/** Deals sit on the day they closed, or on the day they are expected to. */
const dealDay = (d: DealItem) => d.closedOn || d.expectedCloseDate || '';

const FOLLOW_UP_ICON: Record<FollowUpItem['type'], string> = { Call: 'phone', WhatsApp: 'whatsapp', Email: 'mail', Meeting: 'users' };

const FILTERS: { key: 'all' | EventKind; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'site-visits', label: 'Site Visits' },
  { key: 'follow-ups', label: 'Follow-ups' },
  { key: 'deals', label: 'Closings' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const parseDay = (s: string) => new Date(`${s}T00:00:00`);

/** Six weeks of days, starting on the Sunday on or before the 1st. */
function monthDays(year: number, month: number): Date[] {
  const start = 1 - new Date(year, month, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, start + i));
}

/** "11:00 AM" sorts after "09:30 AM" and before "02:15 PM". Events without a time come first. */
function minutes(time: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(time.trim());
  if (!m) return -1;
  return (m[3] ? (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0) : Number(m[1])) * 60 + Number(m[2]);
}

function readEvents(): CalEvent[] {
  const visits = readVisits().map((v): CalEvent => ({
    id: `visit-${v.id}`,
    kind: 'site-visits',
    date: v.visitDate,
    time: v.visitTime,
    title: v.buyerName,
    subtitle: v.projectOrUnit,
    person: v.buyerName,
    phone: v.buyerPhone,
    advisor: v.assignedAgent,
    status: { kind: VISIT_STATUS_PILL[v.status], label: v.status },
    href: `/site-visits?selected=${encodeURIComponent(v.id)}`,
    visit: v,
  }));
  const followUps = readFollowUpItems()
    .filter((f) => f.bucket !== 'completed')
    .map((f): CalEvent => ({
      id: `followup-${f.id}`,
      kind: 'follow-ups',
      date: f.dueDate,
      time: f.dueTime,
      title: `${f.type}: ${f.buyerName}`,
      subtitle: f.project,
      person: f.buyerName,
      phone: f.buyerPhone,
      advisor: f.assignedAgent,
      status: f.bucket === 'overdue' ? { kind: 'hot', label: 'Overdue' } : { kind: 'warm', label: f.bucket === 'today' ? 'Due' : 'Upcoming' },
      href: `/follow-ups?selected=${encodeURIComponent(f.id)}`,
      followUp: f,
    }));
  const deals = readDeals()
    .filter((d) => d.stage !== 'lost' && /^\d{4}-\d{2}-\d{2}$/.test(dealDay(d)))
    .map((d): CalEvent => ({
      id: `deal-${d.id}`,
      kind: 'deals',
      date: dealDay(d),
      time: '',
      title: d.title,
      subtitle: `${d.clientName}, ${moneyShort(d.dealValue)}`,
      person: d.clientName,
      phone: d.clientPhone,
      advisor: d.advisorName,
      status: { kind: DEAL_STAGE_MAP[d.stage].pill, label: DEAL_STAGE_MAP[d.stage].label },
      href: `/deals?selected=${encodeURIComponent(d.id)}`,
      deal: d,
    }));
  return [...visits, ...followUps, ...deals].sort((a, b) => a.date.localeCompare(b.date) || minutes(a.time) - minutes(b.time));
}

/** Project and unit are stored in one field, for example "Bayview Residences · Flat 1402 (3 BHK)". */
function splitPlace(text: string, fallbackUnit: string) {
  const [project, unit] = text.split('·').map((s) => s.trim());
  return { project: project || text, unit: unit || fallbackUnit };
}

function VisitDetail({ visit: v, tab }: { visit: SiteVisitItem; tab: string }) {
  if (tab === 'feedback') {
    return (
      <>
        <DetailCard icon="star" title="Feedback" right={v.interestTag && <Pill kind={INTEREST_PILL[v.interestTag]} label={v.interestTag} />}>
          {v.rating || v.likedPoints || v.objections ? (
            <DetailGrid
              pairs={[
                ['Rating', v.rating ? `${v.rating} / 5` : ''],
                ['What They Liked', v.likedPoints],
                ['Objections', v.objections],
              ]}
            />
          ) : (
            <p className="sp-none">No feedback recorded yet.</p>
          )}
        </DetailCard>
        <OverviewCard text={v.agentRemarks} title="Agent remarks" />
        <DetailCard icon="building" title="Properties shown">
          <RecordList
            empty="No properties recorded for this visit yet."
            rows={v.propertiesShown.map((p) => ({
              id: p.id,
              icon: 'building',
              title: p.name,
              sub: p.unit,
              right: <Pill kind={p.reaction === 'Liked' ? 'active' : p.reaction === 'Maybe' ? 'warm' : 'draft'} label={p.reaction} />,
            }))}
          />
        </DetailCard>
      </>
    );
  }
  if (tab === 'activity') {
    return (
      <>
        <DetailCard icon="note" title="Documents">
          <RecordList
            empty="No photos, forms or brochures yet."
            rows={v.docs.map((d) => ({ id: d.label, icon: 'note', title: d.label, sub: d.meta, right: <Pill kind={d.status === 'Pending' ? 'warm' : 'active'} label={d.status} /> }))}
          />
        </DetailCard>
        <DetailCard icon="clock" title="History">
          <RecordList empty="No activity recorded yet." rows={(v.history || []).map((h) => ({ id: h.id, icon: 'clock', title: h.title, sub: `${h.dateTime}, by ${h.by}`, note: h.desc }))} />
        </DetailCard>
      </>
    );
  }
  return (
    <>
      <DetailCard icon="pin" title="Visit">
        <DetailGrid
          pairs={[
            ['Property', v.projectOrUnit],
            ['Location', v.location],
            ['Visitors', plural(v.visitorsCount || 1, 'person', 'people')],
            ['Assigned Agent', v.assignedAgent],
            ['Lead Source', v.leadSource],
            ['Channel Partner', v.channelPartner],
          ]}
        />
      </DetailCard>
      <DetailCard icon="building" title="Requirements">
        <DetailGrid
          pairs={[
            ['Budget', v.budget],
            ['Configuration', v.bhk],
            ['Purpose', v.purpose],
            ['Purchase Timeline', v.purchaseTimeline],
          ]}
        />
      </DetailCard>
      {v.pickupNeeded && (
        <DetailCard icon="car" title="Pickup">
          <DetailGrid
            pairs={[
              ['Address', v.pickupAddress],
              ['Time', v.pickupTime],
              ['Driver', v.driverName],
              ['Vehicle', v.vehicleInfo],
            ]}
          />
        </DetailCard>
      )}
      <DetailCard icon="clock" title="Next step">
        <DetailGrid
          pairs={[
            ['Action', v.nextAction],
            ['Date', v.nextFollowUpDate],
            ['Owner', v.followUpOwner],
          ]}
        />
      </DetailCard>
    </>
  );
}

function FollowUpDetail({ followUp: f }: { followUp: FollowUpItem }) {
  const last = f.conversations[0];
  return (
    <>
      <DetailCard icon="clock" title="Follow-up">
        <DetailGrid
          pairs={[
            ['Type', f.type],
            ['Due', shortDateTime(f.dueDate, f.dueTime)],
            ['Priority', f.priority],
            ['Assigned Agent', f.assignedAgent],
            ['Interested In', f.interestedProperty],
            ['Budget', f.budget],
          ]}
        />
      </DetailCard>
      {last && (
        <DetailCard icon="message" title="Last conversation">
          <RecordList empty="" rows={[{ id: 'last', title: last.title, sub: `${last.date}, ${last.time}`, note: last.desc }]} />
        </DetailCard>
      )}
    </>
  );
}

function DealDetail({ deal: d }: { deal: DealItem }) {
  return (
    <>
      <DetailCard icon="briefcase" title="Deal">
        <DetailGrid
          pairs={[
            ['Property', d.propertyTitle],
            ['Location', d.location],
            ['Deal Value', moneyShort(d.dealValue)],
            ['Received', moneyShort(d.receivedAmount)],
            [d.closedOn ? 'Closed on' : 'Expected closing', shortDate(dealDay(d))],
            ['Advisor', d.advisorName],
          ]}
        />
      </DetailCard>
      <OverviewCard text={d.notes} title="Notes" />
    </>
  );
}

export default function CalendarPage() {
  const router = useRouter();
  const { layout, setAddButton, setHeaderLine, showToast } = useShell();
  const phone = layout === 'mobile';
  const version = useStoreVersion();

  // The build renders this page once, so today's date is only known after the page has loaded in the browser.
  const [view, setView] = useState<{ year: number; month: number; day: string } | null>(null);
  useEffect(() => {
    const now = new Date();
    setView({ year: now.getFullYear(), month: now.getMonth(), day: isoDate(now) });
  }, []);

  const [filter, setFilter] = useState<'all' | EventKind>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const agendaRef = useRef<HTMLDivElement>(null);

  const events = useMemo(() => (version ? readEvents() : []), [version]);
  const day = view?.day || '';

  const dayRef = useRef(day);
  dayRef.current = day;
  useEffect(() => {
    setAddButton('Schedule Visit', () => router.push(`/site-visits?date=${dayRef.current}`));
    return () => setAddButton(null, null);
  }, [router, setAddButton]);

  const monthPrefix = view ? `${view.year}-${pad(view.month + 1)}` : '';
  const monthEvents = useMemo(() => events.filter((e) => e.date.startsWith(monthPrefix)), [events, monthPrefix]);
  const shown = filter === 'all' ? monthEvents : monthEvents.filter((e) => e.kind === filter);

  const byDay = new Map<string, CalEvent[]>();
  shown.forEach((e) => byDay.set(e.date, [...(byDay.get(e.date) || []), e]));

  const headerLine = view ? `${MONTH_NAMES[view.month]} ${view.year}, ${plural(monthEvents.length, 'event')}` : '';
  useEffect(() => {
    setHeaderLine(headerLine);
    return () => setHeaderLine('');
  }, [headerLine, setHeaderLine]);

  // The desktop pane opens on the next event from today, then follows the list.
  const selected = shown.find((e) => e.id === activeId) || (phone ? null : shown.find((e) => e.date >= day) || shown[shown.length - 1] || null);

  // Open the list at today, or at the next day with events, when the month is first shown.
  const listReady = !!view && events.length > 0;
  useEffect(() => {
    const agenda = agendaRef.current;
    if (!listReady || !agenda) return;
    const next = Array.from(agenda.querySelectorAll<HTMLElement>('[data-day]')).find((el) => el.dataset.day! >= dayRef.current);
    if (next && !phone) agenda.scrollTop = next.offsetTop - agenda.offsetTop;
  }, [listReady, phone]);

  if (!view) return <section className="sp" aria-busy="true" aria-label="Loading calendar" />;

  const shiftMonth = (delta: number) => {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth(), day: isoDate(d) });
  };

  const selectDay = (d: Date) => {
    const key = isoDate(d);
    setView({ year: d.getFullYear(), month: d.getMonth(), day: key });
    setCollapsed((prev) => ({ ...prev, [key]: false }));
    requestAnimationFrame(() => agendaRef.current?.querySelector(`[data-day="${key}"]`)?.scrollIntoView({ block: 'nearest' }));
  };

  const openEvent = (e: CalEvent) => {
    setActiveId(e.id);
    setTab('overview');
    setView({ ...view, day: e.date });
    if (phone) setMobileOpen(true);
  };

  const convertToDeal = (e: CalEvent) => {
    const v = e.visit;
    const f = e.followUp;
    const place = splitPlace(v?.projectOrUnit || f?.interestedProperty || e.subtitle, v?.bhk || '');
    const created = saveDeal({
      title: `${e.person}, ${place.project}`,
      clientName: e.person,
      clientPhone: e.phone,
      clientEmail: v?.buyerEmail || f?.buyerEmail || '',
      source: v?.leadSource || '',
      nextFollowUp: v?.nextFollowUpDate || (f ? shortDateTime(f.dueDate, f.dueTime) : ''),
      buyerBudget: v?.budget || f?.budget || '',
      buyerRequirements: v ? [v.bhk, v.purpose, v.location].filter(Boolean).join(', ') : '',
      coApplicants: [],
      projectName: place.project,
      tower: '',
      unitNumber: place.unit,
      unitAvailability: 'Available',
      propertyTitle: v?.projectOrUnit || f?.interestedProperty || e.subtitle,
      location: v?.location || '',
      propertyType: (v?.bhk || place.unit).toLowerCase().includes('villa') ? 'Villa' : 'Apartment',
      stage: 'negotiation',
      dealValue: 0,
      bookingAmount: 0,
      receivedAmount: 0,
      commissionAmount: 0,
      advisorName: e.advisor,
      expectedCloseDate: '',
      paymentMode: '',
      notes: v?.agentRemarks || '',
    });
    showToast(`Deal ${created.id} created. Add its value and closing date.`);
    router.push(`/deals?selected=${encodeURIComponent(created.id)}`);
  };

  const renderDetail = () => {
    if (!selected) {
      return (
        <div className="sp-detail-body">
          <EmptyState icon="calendar" title="No event selected" text={shown.length ? 'Pick an event from the list to see its details.' : 'There is nothing on the calendar this month.'} />
        </div>
      );
    }
    const e = selected;
    const tabs = e.visit
      ? [
          { key: 'overview', label: 'Overview' },
          { key: 'feedback', label: 'Feedback' },
          { key: 'activity', label: 'Activity & Files' },
        ]
      : [];
    return (
      <>
        <div className={phone ? 'sp-detail-head' : 'desktop-drawer-header-box sp-detail-head'}>
          <DetailHeader
            avatar={initials(e.person)}
            title={e.person}
            pill={
              <PillGroup>
                <Pill kind={e.status.kind} label={e.status.label} />
              </PillGroup>
            }
            subtitle={e.kind === 'deals' ? e.title : e.subtitle}
            chips={[
              { icon: 'calendar', text: shortDateTime(e.date, e.time) },
              { icon: 'phone', text: e.phone },
              { icon: 'user', text: e.advisor },
            ]}
            onClose={phone ? () => setMobileOpen(false) : undefined}
          />
        </div>
        {tabs.length > 0 && (
          <div className={`sheet-tabs-nav ${phone ? '' : 'desktop-tabs-nav'} sp-detail-tabs scroll-row`} role="tablist" aria-label="Visit sections">
            {tabs.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`sheet-tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className={`sheet-body-scroll ${phone ? '' : 'desktop-body-scroll'} sp-detail-body`}>
          <div key={`${e.id}-${tab}`} className="sp-content list-fade">
            {e.visit && <VisitDetail visit={e.visit} tab={tab} />}
            {e.followUp && <FollowUpDetail followUp={e.followUp} />}
            {e.deal && <DealDetail deal={e.deal} />}
          </div>
        </div>
        <div className={`sheet-sticky-footer sp-detail-foot ${phone ? '' : 'desktop-drawer-footer'}`}>
          <button type="button" className="btn-confirm-booking" onClick={() => router.push(e.href)}>
            {e.kind === 'deals' ? 'Open deal' : e.kind === 'follow-ups' ? 'Open follow-up' : 'Open site visit'}
          </button>
          <div className="sheet-quick-actions-grid sp-quick" style={{ ['--sp-cols' as string]: e.deal ? 2 : 3 }}>
            <button type="button" className="quick-action-col-btn btn-act-call" disabled={!e.phone} onClick={() => callPhone(e.phone)}>
              <Icon name="phone" size={18} stroke={2.2} />
              <span>Call</span>
            </button>
            <button
              type="button"
              className="quick-action-col-btn btn-act-msg"
              disabled={!e.phone}
              onClick={() => openWhatsApp(e.phone, `Hi ${e.person}, regarding ${e.kind === 'deals' ? e.title : e.subtitle} on ${shortDateTime(e.date, e.time)}.`)}
            >
              <Icon name="whatsapp" size={18} stroke={2.2} />
              <span>WhatsApp</span>
            </button>
            {!e.deal && (
              <button type="button" className="quick-action-col-btn btn-act-fwd" onClick={() => convertToDeal(e)}>
                <Icon name="briefcase" size={18} stroke={2.2} />
                <span>Create Deal</span>
              </button>
            )}
          </div>
        </div>
      </>
    );
  };

  const todayKey = isoDate(new Date());
  // On phones the page title is in the top bar.
  const MonthHeading = phone ? 'h2' : 'h1';
  // Phones scroll the whole page, so this month's past days start closed and today comes first below the month.
  const closedByDefault = (date: string) => phone && date < todayKey && todayKey.startsWith(monthPrefix);
  const list = (
    <div className={phone ? 'cal-phone' : 'desktop-compact-list-view'}>
      <div className="compact-list-header cal-head">
        <div className="cal-nav">
          <div className="cal-nav-group">
            <button type="button" className="cal-arrow" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
              <Icon name="chevronLeft" size={16} stroke={2.5} />
            </button>
            <MonthHeading className="cal-nav-label" aria-live="polite">
              {MONTH_NAMES[view.month]} {view.year}
            </MonthHeading>
            <button type="button" className="cal-arrow" aria-label="Next month" onClick={() => shiftMonth(1)}>
              <Icon name="chevronRight" size={16} stroke={2.5} />
            </button>
          </div>
          <button type="button" className="cal-today" disabled={day === todayKey} onClick={() => selectDay(new Date())}>
            Today
          </button>
        </div>

        <div className="cal-grid">
          <div className="cal-weekdays" aria-hidden="true">
            {GRID_DAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="cal-days">
            {monthDays(view.year, view.month).map((d) => {
              const key = isoDate(d);
              const count = byDay.get(key)?.length || 0;
              const label = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
              return (
                <button
                  key={key}
                  type="button"
                  className={`cal-day ${d.getMonth() !== view.month ? 'is-out' : ''} ${key === day ? 'is-selected' : ''} ${key === todayKey ? 'is-today' : ''}`}
                  aria-pressed={key === day}
                  aria-current={key === todayKey ? 'date' : undefined}
                  aria-label={count ? `${label}, ${plural(count, 'event')}` : label}
                  onClick={() => selectDay(d)}
                >
                  {d.getDate()}
                  {count > 0 && <i className={`cal-dot is-${count >= 3 ? 'high' : count === 2 ? 'med' : 'low'}`} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist" aria-label="Events by type">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={`compact-tab-btn ${filter === f.key ? 'active' : ''}`} onClick={() => setFilter(f.key)}>
              {f.label} <span className="tab-count">{f.key === 'all' ? monthEvents.length : monthEvents.filter((e) => e.kind === f.key).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div ref={agendaRef} className="compact-list-items cal-agenda">
        {!byDay.size && <EmptyState compact icon="calendar" title={`Nothing in ${MONTH_NAMES[view.month]}`} text="Site visits, follow-ups and deal closings appear here on their dates." />}
        {[...byDay].map(([date, items]) => {
          const isCollapsed = collapsed[date] ?? closedByDefault(date);
          return (
            <section key={date} data-day={date} className={`cal-section ${date === day ? 'is-selected' : ''} ${isCollapsed ? 'is-collapsed' : ''}`}>
              <h2 className="cal-section-heading">
                <button type="button" className="cal-section-head" aria-expanded={!isCollapsed} onClick={() => setCollapsed((prev) => ({ ...prev, [date]: !isCollapsed }))}>
                  <span className="cal-section-title">{parseDay(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  <span className="cal-section-meta">
                    {plural(items.length, 'event')}
                    <Icon name="chevronDown" size={14} className="cal-chev" />
                  </span>
                </button>
              </h2>
              {!isCollapsed && (
                <div className="cal-timeline">
                  {items.map((e) => (
                    <div key={e.id} className="cal-item-row">
                      <span className="cal-time">{e.time || 'All day'}</span>
                      <button
                        type="button"
                        className={`compact-booking-card cal-card ${!phone && selected?.id === e.id ? 'active' : ''}`}
                        aria-current={(!phone && selected?.id === e.id) || undefined}
                        onClick={() => openEvent(e)}
                      >
                        <span className={`item-icon-box ${KIND[e.kind].iconBox}`} aria-hidden="true">
                          <Icon name={e.followUp ? FOLLOW_UP_ICON[e.followUp.type] : KIND[e.kind].icon} size={18} />
                        </span>
                        <span className="cal-card-text">
                          <span className="cal-card-title">{e.title}</span>
                          <span className="cal-card-sub">{e.subtitle}</span>
                        </span>
                        <Pill kind={e.status.kind} label={e.status.label} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );

  if (phone) {
    return (
      <section className="sp sp-phone" data-sp="calendar" aria-label="Calendar">
        {list}
        <DetailSheet open={mobileOpen && !!selected} title={selected?.person || 'Event'} onClose={() => setMobileOpen(false)}>
          {renderDetail()}
        </DetailSheet>
      </section>
    );
  }
  return (
    <section className="sp sp-desk desktop-workspace-split has-open-detail" data-sp="calendar" aria-label="Calendar">
      <div className="desktop-table-container">{list}</div>
      <aside className={`desktop-details-drawer open sp-detail ${!selected ? 'is-empty' : ''}`} aria-label={selected ? `Event: ${selected.person}` : 'Event'}>
        {renderDetail()}
      </aside>
    </section>
  );
}
