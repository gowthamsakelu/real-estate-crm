'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { DetailCard, DetailGrid, DetailHeader, OverviewCard, Pill } from '@/components/shared/PageUi';
import { Icon } from '@/lib/icons';
import { initials, moneyShort, readLeads } from '@/lib/lead-store';
import { DEAL_STAGE_MAP, readDeals, saveDeal } from '@/lib/deal-store';
import {
  INTEREST_PILL,
  patchVisit,
  readVisits,
  VISIT_STATUS_PILL,
  type InterestTemp,
  type SiteVisitItem,
  type VisitHistoryItem,
} from '@/lib/site-visit-store';

type CalCategory = 'all' | 'site-visits' | 'follow-ups' | 'deals';
type DetailTab = 'overview' | 'shown' | 'feedback' | 'activity';

interface CalShownUnit {
  unit: string;
  price: string;
  response: 'Liked' | 'Maybe' | 'Rejected';
  brochure: 'Shared' | 'Pending';
}

interface CalEvent {
  id: string;
  visitId?: string;
  date: string;
  time: string;
  category: Exclude<CalCategory, 'all'>;
  title: string;
  subtitle: string;
  personName: string;
  phone: string;
  email: string;
  location: string;
  advisor: string;
  source: string;
  channelPartner: string;
  visitorsCount: number;
  statusLabel: string;
  statusPill: string;
  budget: string;
  bhk: string;
  purpose: string;
  timeline: string;
  pickupNeeded: boolean;
  pickupAddress: string;
  pickupTime: string;
  driver: string;
  vehicle: string;
  shownUnits: CalShownUnit[];
  interest: InterestTemp;
  rating: number;
  liked: string;
  objection: string;
  remarks: string;
  nextAction: string;
  nextActionDate: string;
  nextActionOwner: string;
  history: VisitHistoryItem[];
  files: { label: string; status: string; meta: string }[];
  targetHref: string;
}

const GRID_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s: string) => new Date(`${s}T00:00:00`);

function monthWeeks(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const weeks: Date[][] = [];
  const cur = new Date(start);
  for (let w = 0; w < 6; w++) {
    const row: Date[] = [];
    for (let d = 0; d < 7; d++) {
      row.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(row);
  }
  return weeks;
}

const CAT_META: Record<Exclude<CalCategory, 'all'>, { label: string; icon: string; iconBox: string }> = {
  'site-visits': { label: 'Site Visits', icon: 'pin', iconBox: 'item-icon-camera' },
  'follow-ups': { label: 'Follow-ups', icon: 'clock', iconBox: 'item-icon-raft' },
  deals: { label: 'Deal Closings', icon: 'briefcase', iconBox: 'item-icon-bed' },
};

function visitToEvent(v: SiteVisitItem): CalEvent {
  return {
    id: `cal-sv-${v.id}`,
    visitId: v.id,
    date: v.visitDate,
    time: v.visitTime,
    category: 'site-visits',
    title: `${v.buyerName} — Site Visit`,
    subtitle: v.projectOrUnit,
    personName: v.buyerName,
    phone: v.buyerPhone,
    email: v.buyerEmail,
    location: v.location,
    advisor: v.assignedAgent,
    source: v.leadSource,
    channelPartner: v.channelPartner || 'None',
    visitorsCount: v.visitorsCount || 1,
    statusLabel: v.status,
    statusPill: VISIT_STATUS_PILL[v.status],
    budget: v.budget,
    bhk: v.bhk,
    purpose: v.purpose,
    timeline: v.purchaseTimeline,
    pickupNeeded: v.pickupNeeded,
    pickupAddress: v.pickupAddress,
    pickupTime: v.pickupTime,
    driver: v.driverName,
    vehicle: v.vehicleInfo,
    shownUnits: v.propertiesShown.map((p) => ({
      unit: p.unit || p.name,
      price: v.budget.split('–')[0]?.trim() || '—',
      response: p.reaction,
      brochure: v.docs.some((d) => d.label.toLowerCase().includes('brochure') && d.status === 'Shared') ? 'Shared' : 'Pending',
    })),
    interest: v.interestTag || 'Warm',
    rating: v.rating || 4,
    liked: v.likedPoints || '',
    objection: v.objections || '',
    remarks: v.agentRemarks || '',
    nextAction: v.nextAction,
    nextActionDate: v.nextFollowUpDate,
    nextActionOwner: v.followUpOwner,
    history: v.history || [],
    files: v.docs.filter((d) => !d.label.toLowerCase().includes('brochure')),
    targetHref: `/site-visits?selected=${encodeURIComponent(v.id)}`,
  };
}

export default function CalendarPage() {
  const router = useRouter();
  const { layout, globalSearch, setAddButton, showToast } = useShell();
  const phone = layout === 'mobile';

  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11);
  const [selectedDate, setSelectedDate] = useState('2026-12-28');
  const [category, setCategory] = useState<CalCategory>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Editable feedback draft for the selected event
  const [fbDraft, setFbDraft] = useState<{
    interest: InterestTemp;
    rating: number;
    liked: string;
    objection: string;
    remarks: string;
  }>({ interest: 'Warm', rating: 4, liked: '', objection: '', remarks: '' });

  useEffect(() => {
    setAddButton('Schedule Visit', () => router.push('/site-visits'));
    return () => setAddButton(null, null);
  }, [router, setAddButton]);

  const loadAllEvents = useCallback(() => {
    const visits = readVisits().map(visitToEvent);

    const deals = readDeals()
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.expectedCloseDate || ''))
      .map((d): CalEvent => {
        const st = DEAL_STAGE_MAP[d.stage] || DEAL_STAGE_MAP.negotiation;
        return {
          id: `cal-dl-${d.id}`,
          date: d.expectedCloseDate,
          time: '04:00 PM',
          category: 'deals',
          title: `${d.title} (${moneyShort(d.dealValue)})`,
          subtitle: `${d.clientName} · ${d.propertyTitle}`,
          personName: d.clientName,
          phone: d.clientPhone,
          email: d.clientEmail,
          location: d.location,
          advisor: d.advisorName,
          source: d.source || 'Direct',
          channelPartner: 'None',
          visitorsCount: 2,
          statusLabel: st.label,
          statusPill: st.pill,
          budget: d.buyerBudget || moneyShort(d.dealValue),
          bhk: d.unitNumber || d.propertyType,
          purpose: 'Own Use',
          timeline: d.expectedCloseDate,
          pickupNeeded: false,
          pickupAddress: '—',
          pickupTime: '—',
          driver: '—',
          vehicle: '—',
          shownUnits: [{ unit: d.unitNumber || d.propertyTitle, price: moneyShort(d.dealValue), response: 'Liked', brochure: 'Shared' }],
          interest: 'Hot',
          rating: 5,
          liked: d.buyerRequirements || d.notes,
          objection: 'None',
          remarks: d.notes,
          nextAction: d.nextFollowUp || 'Agreement Closure',
          nextActionDate: d.expectedCloseDate,
          nextActionOwner: d.advisorName,
          history: [{ id: 'dl-h1', dateTime: d.expectedCloseDate, title: `Deal Stage: ${st.label}`, desc: d.notes, by: d.advisorName }],
          files: [{ label: 'Booking Form & Agreement', status: 'Uploaded', meta: d.paymentMode || 'Deal Docs' }],
          targetHref: `/deals?selected=${encodeURIComponent(d.id)}`,
        };
      });

    const followUps: CalEvent[] = readLeads()
      .filter((l) => l.status === 'hot' || l.status === 'warm')
      .slice(0, 3)
      .map((l, idx): CalEvent => ({
        id: `cal-fu-${l.id}`,
        date: `2026-12-${27 + idx}`,
        time: `${10 + idx}:30 AM`,
        category: 'follow-ups',
        title: `Follow-up: ${l.name}`,
        subtitle: `${l.configuration} ${l.propertyType} · ${l.preferredLocation}`,
        personName: l.name,
        phone: l.phone,
        email: l.email,
        location: l.preferredLocation,
        advisor: l.assignedToName || 'Unassigned',
        source: l.source || 'Website',
        channelPartner: 'None',
        visitorsCount: 1,
        statusLabel: l.status.toUpperCase(),
        statusPill: l.status,
        budget: l.budgetMax ? moneyShort(l.budgetMax) : '—',
        bhk: l.configuration || l.propertyType,
        purpose: l.interestType === 'Invest' ? 'Investment' : 'Own Use',
        timeline: l.timeline || '1 - 3 months',
        pickupNeeded: false,
        pickupAddress: '—',
        pickupTime: '—',
        driver: '—',
        vehicle: '—',
        shownUnits: [],
        interest: l.status === 'hot' ? 'Hot' : 'Warm',
        rating: 4,
        liked: l.notes,
        objection: '—',
        remarks: l.notes,
        nextAction: 'Follow-up call & schedule site visit',
        nextActionDate: `2026-12-${27 + idx}`,
        nextActionOwner: l.assignedToName || 'Sales Advisor',
        history: [{ id: `fu-h-${l.id}`, dateTime: `2026-12-${27 + idx}`, title: 'Follow-up Scheduled', desc: l.notes || 'Lead follow-up', by: l.assignedToName || 'CRM' }],
        files: [],
        targetHref: `/leads?selected=${encodeURIComponent(l.id)}`,
      }));

    setEvents([...visits, ...followUps, ...deals].sort((a, b) => a.date.localeCompare(b.date)));
  }, []);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  const selectedEvent = useMemo(() => events.find((e) => e.id === activeId) || null, [events, activeId]);

  useEffect(() => {
    if (!selectedEvent) return;
    setFbDraft({
      interest: selectedEvent.interest,
      rating: selectedEvent.rating,
      liked: selectedEvent.liked,
      objection: selectedEvent.objection,
      remarks: selectedEvent.remarks,
    });
  }, [selectedEvent]);

  const monthPrefix = `${year}-${pad(month + 1)}`;

  const monthEvents = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return events.filter((e) => {
      if (!e.date.startsWith(monthPrefix)) return false;
      if (q && !`${e.title} ${e.subtitle} ${e.advisor} ${e.location}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [events, monthPrefix, globalSearch]);

  const filteredEvents = useMemo(
    () => (category === 'all' ? monthEvents : monthEvents.filter((e) => e.category === category)),
    [monthEvents, category]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const ev of filteredEvents) {
      const arr = map.get(ev.date) || [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredEvents]);

  const density = useMemo(() => {
    const counts: Record<string, 'low' | 'med' | 'high'> = {};
    const raw: Record<string, number> = {};
    for (const ev of filteredEvents) raw[ev.date] = (raw[ev.date] || 0) + 1;
    Object.entries(raw).forEach(([k, n]) => {
      counts[k] = n >= 3 ? 'high' : n === 2 ? 'med' : 'low';
    });
    return counts;
  }, [filteredEvents]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const todayStr = ymd(new Date());
  const weeks = useMemo(() => monthWeeks(year, month), [year, month]);

  const counts = {
    all: monthEvents.length,
    'site-visits': monthEvents.filter((e) => e.category === 'site-visits').length,
    'follow-ups': monthEvents.filter((e) => e.category === 'follow-ups').length,
    deals: monthEvents.filter((e) => e.category === 'deals').length,
  };

  const handleSaveFeedback = () => {
    if (!selectedEvent) return;
    if (selectedEvent.visitId) {
      patchVisit(
        selectedEvent.visitId,
        {
          interestTag: fbDraft.interest,
          rating: fbDraft.rating,
          likedPoints: fbDraft.liked,
          objections: fbDraft.objection,
          agentRemarks: fbDraft.remarks,
        },
        {
          dateTime: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          title: 'Feedback Updated',
          desc: `Marked ${fbDraft.interest} (${fbDraft.rating}/5). ${fbDraft.remarks}`.trim(),
          by: selectedEvent.advisor,
        }
      );
      loadAllEvents();
    }
    showToast('Feedback saved.');
  };

  const handleConvertToDeal = () => {
    if (!selectedEvent) return;
    const projectPart = selectedEvent.subtitle.split('·')[0]?.trim() || selectedEvent.subtitle;
    const unitPart = selectedEvent.subtitle.split('·')[1]?.trim() || selectedEvent.bhk;
    const created = saveDeal({
      title: `${selectedEvent.personName} — ${projectPart}`,
      clientName: selectedEvent.personName,
      clientPhone: selectedEvent.phone,
      clientEmail: selectedEvent.email,
      source: selectedEvent.source,
      nextFollowUp: selectedEvent.nextActionDate,
      buyerBudget: selectedEvent.budget,
      buyerRequirements: `${selectedEvent.bhk} · ${selectedEvent.purpose} · ${selectedEvent.location}`,
      coApplicants: [],
      projectName: projectPart,
      tower: 'Tower A',
      unitNumber: unitPart,
      unitAvailability: 'Reserved',
      propertyTitle: selectedEvent.subtitle,
      location: selectedEvent.location,
      propertyType: selectedEvent.bhk.toLowerCase().includes('villa') ? 'Villa' : 'Apartment',
      stage: 'negotiation',
      dealValue: 0,
      bookingAmount: 0,
      receivedAmount: 0,
      commissionAmount: 0,
      advisorName: selectedEvent.advisor,
      expectedCloseDate: '',
      paymentMode: 'TBD',
      notes: fbDraft.remarks || selectedEvent.remarks,
    });
    showToast(`Converted to Deal ${created.id}.`);
    router.push(`/deals?selected=${encodeURIComponent(created.id)}`);
  };

  const renderDetailPane = () => {
    if (!selectedEvent) {
      return (
        <div className="sp-soon" style={{ margin: 'auto', padding: 24 }}>
          <div className="state-box">
            <div className="sp-soon-icon">
              <Icon name="calendar" size={26} />
            </div>
            <h4>Coming soon</h4>
            <p>Select an item on the left to view its site visit details.</p>
          </div>
        </div>
      );
    }

    const brochures = selectedEvent.files.filter((f) => f.label.toLowerCase().includes('brochure'));
    const visitFiles = selectedEvent.files.filter((f) => !f.label.toLowerCase().includes('brochure'));

    return (
      <>
        <div className={phone ? 'sp-detail-head' : 'desktop-drawer-header-box sp-detail-head'}>
          <DetailHeader
            avatar={initials(selectedEvent.personName)}
            title={selectedEvent.personName}
            pill={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Pill kind={selectedEvent.statusPill} label={selectedEvent.statusLabel} />
                <Pill kind={INTEREST_PILL[selectedEvent.interest]} label={selectedEvent.interest} />
              </span>
            }
            subtitle={`${selectedEvent.phone || 'No phone'} · ${selectedEvent.subtitle}`}
            chips={[
              { icon: 'calendar', text: `${selectedEvent.date} · ${selectedEvent.time}` },
              { icon: 'user', text: selectedEvent.advisor },
              ...(selectedEvent.pickupNeeded ? [{ icon: 'pin', text: 'Pickup Requested' }] : []),
            ]}
            onClose={phone ? () => setMobileOpen(false) : undefined}
          />
        </div>

        <div className={`sheet-tabs-nav ${phone ? '' : 'desktop-tabs-nav'} sp-detail-tabs scroll-row`} role="tablist">
          {([
            ['overview', 'Overview'],
            ['shown', `Properties Shown (${selectedEvent.shownUnits.length})`],
            ['feedback', 'Feedback & Follow-up'],
            ['activity', 'Activity & Files'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={detailTab === key}
              className={`sheet-tab-btn ${detailTab === key ? 'active' : ''}`}
              onClick={() => setDetailTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={`sheet-body-scroll ${phone ? '' : 'desktop-body-scroll'} sp-detail-body`}>
          <div className="sp-content">
            {detailTab === 'overview' && (
              <>
                <DetailCard
                  icon="pin"
                  title="Visit Info"
                  right={
                    <button type="button" className="btn-edit-action" onClick={() => router.push(selectedEvent.targetHref)}>
                      <Icon name="edit" size={14} /> Open
                    </button>
                  }
                >
                  <DetailGrid
                    pairs={[
                      ['Property / Unit', selectedEvent.subtitle],
                      ['Assigned Agent', selectedEvent.advisor],
                      ['Channel Partner', selectedEvent.channelPartner],
                      ['Lead Source', selectedEvent.source],
                      ['Number of Visitors', `${selectedEvent.visitorsCount} ${selectedEvent.visitorsCount === 1 ? 'Visitor' : 'Visitors'}`],
                      ['Location', selectedEvent.location || '—'],
                    ]}
                  />
                </DetailCard>
                <DetailCard icon="building" title="Buyer Requirements">
                  <DetailGrid
                    pairs={[
                      ['Budget', selectedEvent.budget],
                      ['BHK / Configuration', selectedEvent.bhk],
                      ['Preferred Location', selectedEvent.location || '—'],
                      ['Purpose', selectedEvent.purpose],
                      ['Purchase Timeline', selectedEvent.timeline],
                    ]}
                  />
                </DetailCard>
                {selectedEvent.pickupNeeded && (
                  <DetailCard icon="pin" title="Pickup & Drop" right={<Pill kind="active" label="Pickup Scheduled" />}>
                    <DetailGrid
                      pairs={[
                        ['Pickup Address', selectedEvent.pickupAddress],
                        ['Pickup Time', selectedEvent.pickupTime],
                        ['Driver', selectedEvent.driver],
                        ['Vehicle', selectedEvent.vehicle],
                      ]}
                    />
                  </DetailCard>
                )}
              </>
            )}

            {detailTab === 'shown' && (
              <>
                <DetailCard icon="layers" title="Properties Shown">
                  {selectedEvent.shownUnits.length ? (
                    <div className="sp-group">
                      {selectedEvent.shownUnits.map((u, idx) => (
                        <div key={idx} className="sp-linkrow">
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="building" size={18} />
                          </span>
                          <div className="sp-linkrow-text">
                            <b>{u.unit}</b>
                            <small>{u.price}</small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={u.response === 'Liked' ? 'active' : u.response === 'Maybe' ? 'warm' : 'hot'} label={u.response} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sp-none">No properties shown recorded yet.</p>
                  )}
                </DetailCard>
                <DetailCard icon="note" title="Brochure Shared">
                  {brochures.length ? (
                    <div className="sp-group">
                      {brochures.map((b, idx) => (
                        <div key={idx} className="sp-linkrow">
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="note" size={18} />
                          </span>
                          <div className="sp-linkrow-text">
                            <b>{b.label}</b>
                            <small>{b.meta}</small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={b.status === 'Pending' ? 'warm' : 'active'} label={b.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sp-none">No brochure shared yet.</p>
                  )}
                </DetailCard>
              </>
            )}

            {detailTab === 'feedback' && (
              <>
                <DetailCard
                  icon="sparkles"
                  title="Feedback"
                  right={<Pill kind={INTEREST_PILL[selectedEvent.interest]} label={selectedEvent.interest} />}
                >
                  <DetailGrid
                    pairs={[
                      ['Interest', selectedEvent.interest || 'Pending Feedback'],
                      ['Rating', selectedEvent.rating ? `${selectedEvent.rating} / 5` : '—'],
                      ['What They Liked', selectedEvent.liked || '—'],
                      ['Objections', selectedEvent.objection || 'None recorded'],
                    ]}
                  />
                </DetailCard>
                <OverviewCard text={selectedEvent.remarks} title="Agent Remarks" />
                <DetailCard icon="clock" title="Follow-up">
                  <DetailGrid
                    pairs={[
                      ['Next Action', selectedEvent.nextAction],
                      ['Follow-up Date', selectedEvent.nextActionDate],
                      ['Person Responsible', selectedEvent.nextActionOwner],
                    ]}
                  />
                </DetailCard>
              </>
            )}

            {detailTab === 'activity' && (
              <>
                <DetailCard icon="note" title="Visit Photo & Signed Visit Form">
                  {visitFiles.length ? (
                    <div className="sp-group">
                      {visitFiles.map((f, idx) => (
                        <div key={idx} className="sp-linkrow">
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="note" size={18} />
                          </span>
                          <div className="sp-linkrow-text">
                            <b>{f.label}</b>
                            <small>{f.meta}</small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={f.status === 'Pending' ? 'warm' : 'active'} label={f.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sp-none">No visit photos or signed forms uploaded yet.</p>
                  )}
                </DetailCard>
                <DetailCard icon="clock" title="Activity History">
                  {selectedEvent.history.length ? (
                    <div className="sp-group">
                      {selectedEvent.history.map((h) => (
                        <div key={h.id} className="sp-linkrow" style={{ alignItems: 'flex-start' }}>
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="clock" size={18} />
                          </span>
                          <div className="sp-linkrow-text" style={{ whiteSpace: 'normal' }}>
                            <b>{h.title}</b>
                            <small>
                              {h.dateTime} · By {h.by}
                            </small>
                            <small style={{ color: '#334155', marginTop: 4, whiteSpace: 'normal' }}>{h.desc}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="sp-none">No activity recorded yet.</p>
                  )}
                </DetailCard>
              </>
            )}
          </div>
        </div>

        <div className={`sheet-sticky-footer ${phone ? '' : 'desktop-drawer-footer'}`}>
          <button type="button" className="btn-confirm-booking" onClick={handleConvertToDeal}>
            <Icon name="briefcase" size={16} stroke={2.4} />
            Convert to Deal
          </button>
          <div className="sheet-quick-actions-grid" style={{ ['--sp-cols' as string]: 3 }}>
            <button
              type="button"
              className="quick-action-col-btn btn-act-call"
              disabled={!selectedEvent.phone}
              onClick={() => {
                if (selectedEvent.phone) window.location.href = `tel:${selectedEvent.phone.replace(/\s+/g, '')}`;
              }}
            >
              <Icon name="phone" size={20} stroke={2.2} />
              <span>Call</span>
            </button>
            <button
              type="button"
              className="quick-action-col-btn btn-act-msg"
              disabled={!selectedEvent.phone}
              onClick={() => {
                const digits = selectedEvent.phone.replace(/\D+/g, '');
                if (digits) window.open(`https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${selectedEvent.personName}, regarding ${selectedEvent.title} on ${selectedEvent.date} at ${selectedEvent.time}.`)}`, '_blank', 'noopener');
              }}
            >
              <Icon name="whatsapp" size={20} stroke={2.2} />
              <span>WhatsApp</span>
            </button>
            <button type="button" className="quick-action-col-btn btn-act-fwd" onClick={() => router.push(selectedEvent.targetHref)}>
              <Icon name="edit" size={20} stroke={2.2} />
              <span>Open Record</span>
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <section className={`sp ${phone ? 'sp-phone' : 'sp-desk desktop-workspace-split has-open-detail'}`} data-sp="calendar">
      <div className={phone ? '' : 'desktop-table-container'}>
        <div className={phone ? '' : 'desktop-compact-list-view'}>
          <div className="compact-list-header cal-head">
            <div className="cal-nav">
              <div className="cal-nav-group">
                <button type="button" className="cal-arrow" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                  <Icon name="chevronRight" size={15} stroke={2.5} className="cal-flip" />
                </button>
                <span className="cal-nav-label">{MONTH_NAMES[month]}</span>
                <button type="button" className="cal-arrow" aria-label="Next month" onClick={() => shiftMonth(1)}>
                  <Icon name="chevronRight" size={15} stroke={2.5} />
                </button>
              </div>
              <span className="cal-count">{monthEvents.length} Events</span>
              <div className="cal-nav-group">
                <button type="button" className="cal-arrow" aria-label="Previous year" onClick={() => shiftMonth(-12)}>
                  <Icon name="chevronRight" size={15} stroke={2.5} className="cal-flip" />
                </button>
                <span className="cal-nav-label">{year}</span>
                <button type="button" className="cal-arrow" aria-label="Next year" onClick={() => shiftMonth(12)}>
                  <Icon name="chevronRight" size={15} stroke={2.5} />
                </button>
              </div>
            </div>

            <div className="cal-grid" role="grid" aria-label="Month">
              <div className="cal-weekdays">
                {GRID_DAYS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="cal-days">
                {weeks.flat().map((d) => {
                  const key = ymd(d);
                  const out = d.getMonth() !== month;
                  const isSel = key === selectedDate;
                  const isToday = key === todayStr;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="gridcell"
                      className={`cal-day ${out ? 'is-out' : ''} ${isSel ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                      aria-selected={isSel}
                      onClick={() => setSelectedDate(key)}
                    >
                      {d.getDate()}
                      {density[key] && <i className={`cal-dot is-${density[key]}`} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cal-foot">
              <span className="cal-foot-date">
                <span className="dot" />
                <span>{parseYmd(selectedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </span>
              <button
                type="button"
                className="cal-today"
                onClick={() => {
                  const now = new Date();
                  setYear(now.getFullYear());
                  setMonth(now.getMonth());
                  setSelectedDate(ymd(now));
                }}
              >
                Go to Today
              </button>
            </div>

            <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist">
              {([
                ['all', 'All'],
                ['site-visits', 'Site Visits'],
                ['follow-ups', 'Follow-ups'],
                ['deals', 'Closings'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={category === key}
                  className={`compact-tab-btn ${category === key ? 'active' : ''}`}
                  onClick={() => setCategory(key)}
                >
                  {label} ({counts[key]})
                </button>
              ))}
            </div>
          </div>

          <div className="compact-list-items cal-agenda">
            {grouped.length ? (
              grouped.map(([date, list]) => {
                const isCol = !!collapsed[date];
                const isSel = date === selectedDate;
                return (
                  <section key={date} className={`cal-section ${isSel ? 'is-selected' : ''} ${isCol ? 'is-collapsed' : ''}`}>
                    <button
                      type="button"
                      className="cal-section-head"
                      aria-expanded={!isCol}
                      onClick={() => setCollapsed((prev) => ({ ...prev, [date]: !prev[date] }))}
                    >
                      <span className="cal-section-title">
                        {parseYmd(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </span>
                      <span className="cal-section-meta">
                        {list.length} {list.length === 1 ? 'item' : 'items'}
                        <Icon name="chevronDown" size={14} className="cal-chev" />
                      </span>
                    </button>
                    {!isCol && (
                      <div className="cal-timeline">
                        {list.map((ev) => {
                          const meta = CAT_META[ev.category];
                          return (
                            <div key={ev.id} className="cal-item-row">
                              <span className="cal-time">{ev.time || 'All day'}</span>
                              <button
                                type="button"
                                className={`compact-booking-card cal-card ${selectedEvent?.id === ev.id ? 'active' : ''}`}
                                onClick={() => {
                                  setActiveId(ev.id);
                                  setDetailTab('overview');
                                  setSelectedDate(ev.date);
                                  if (phone) setMobileOpen(true);
                                }}
                              >
                                <div className={`item-icon-box ${meta.iconBox}`}>
                                  <Icon name={meta.icon} size={18} />
                                </div>
                                <span className="cal-card-text">
                                  <span className="cal-card-title">{ev.title}</span>
                                  <span className="cal-card-sub">{ev.subtitle}</span>
                                </span>
                                <Pill kind={ev.statusPill} label={ev.statusLabel} />
                                <Icon name="chevronRight" size={16} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })
            ) : (
              <div className="state-box">
                <h4>No events in {MONTH_NAMES[month]}</h4>
                <p>Site visits, follow-ups, and deal closings appear here on their dates.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {!phone && (
        <aside className={`desktop-details-drawer open sp-detail ${!selectedEvent ? 'is-empty' : ''}`} aria-live="polite">
          {renderDetailPane()}
        </aside>
      )}

      {phone && (
        <>
          <div className={`sheet-backdrop sp-sheet-backdrop ${mobileOpen ? 'is-open' : ''}`} onClick={() => setMobileOpen(false)} />
          <div className={`sp-detail sp-detail-screen ${mobileOpen ? 'is-open' : ''}`} aria-live="polite">
            <div className="sheet-drag-handle-bar">
              <div className="sheet-handle" />
            </div>
            {renderDetailPane()}
          </div>
        </>
      )}
    </section>
  );
}
