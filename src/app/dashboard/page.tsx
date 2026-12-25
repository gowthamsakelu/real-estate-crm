'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/lib/icons';
import { readLeads, type Lead } from '@/lib/lead-store';

type PeriodKey = 'today' | '1w' | '1m' | '6m' | 'year';

const RANGES: [PeriodKey, string][] = [
  ['today', 'Today'],
  ['1w', '1 Week'],
  ['1m', '1 Month'],
  ['6m', '6 Months'],
  ['year', 'Year'],
];

const PERIOD_FACTOR: Record<PeriodKey, number> = {
  today: 1,
  '1w': 3.5,
  '1m': 8,
  '6m': 24,
  year: 42,
};

interface KpiIndicator {
  label: string;
  value: number;
  dotClass: string;
}

interface KpiCardConfig {
  id: string;
  title: string;
  subtitle: string;
  value: number;
  icon: string;
  iconBgClass: string;
  href: string;
  indicators: KpiIndicator[];
}

function DashboardKpiCard({ card, onOpen }: { card: KpiCardConfig; onOpen: (href: string) => void }) {
  return (
    <article
      className="dash-kpi-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(card.href)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(card.href);
        }
      }}
    >
      <div className="dash-kpi-top">
        <div className="dash-kpi-left">
          <div className={`dash-kpi-icon ${card.iconBgClass}`}>
            <Icon name={card.icon} size={20} stroke={2} />
          </div>
          <div className="dash-kpi-title-col">
            <h3 className="dash-kpi-title">{card.title}</h3>
            <span className="dash-kpi-subtitle">{card.subtitle}</span>
          </div>
        </div>
        <div className="dash-kpi-arrow" aria-hidden="true">
          <Icon name="chevronRight" size={16} stroke={2.5} />
        </div>
      </div>

      <div className="dash-kpi-val-row">
        <span className="dash-kpi-val">{card.value.toLocaleString('en-IN')}</span>
      </div>

      <div className="dash-kpi-divider" />

      <div className="dash-kpi-bottom">
        {card.indicators.map((ind) => (
          <div key={ind.label} className="dash-kpi-indicator">
            <div className="dash-ind-label-wrap">
              <span className={`dash-status-dot ${ind.dotClass}`} />
              <span className="dash-ind-label">{ind.label}</span>
            </div>
            <span className="dash-ind-val">{ind.value.toLocaleString('en-IN')}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function SectionHeader({ icon, title, subtitle, tag }: { icon: string; title: string; subtitle: string; tag?: string }) {
  return (
    <div className="dash-section-header">
      <div className="dash-section-title-wrap">
        <div className="dash-section-icon">
          <Icon name={icon} size={18} stroke={2} />
        </div>
        <div>
          <h2 className="dash-section-title">{title}</h2>
          <p className="dash-section-sub">{subtitle}</p>
        </div>
      </div>
      {tag && <span className="dash-alert-tag">{tag}</span>}
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodKey>('today');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [clock, setClock] = useState('');

  useEffect(() => {
    setLeads(readLeads());
    const tick = () => setClock(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }));
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);

  const scale = (base: number) => Math.round(base * PERIOD_FACTOR[period]);

  const categories = useMemo(() => {
    const newCount = leads.filter((l) => l.status === 'new').length;
    const contactedCount = leads.filter((l) => l.status === 'contacted').length;
    const siteVisitLeadCount = leads.filter((l) => l.status === 'site_visit').length;
    const warmCount = leads.filter((l) => l.status === 'warm').length;
    const hotCount = leads.filter((l) => l.status === 'hot').length;
    const convertedCount = leads.filter((l) => l.status === 'converted').length;
    const lostCount = leads.filter((l) => l.status === 'lost').length;
    const currentLeadTotal = newCount + contactedCount + siteVisitLeadCount + warmCount + hotCount;
    const salesLeadTotal = hotCount + convertedCount;

    const leadsManagement: KpiCardConfig[] = [
      {
        id: 'current-lead',
        title: 'Current Lead',
        subtitle: 'Active prospects in pipeline',
        value: currentLeadTotal,
        icon: 'userPlus',
        iconBgClass: 'dash-ico-indigo',
        href: '/leads',
        indicators: [
          { label: 'New', value: newCount, dotClass: 'dot-blue' },
          { label: 'Warm', value: warmCount, dotClass: 'dot-amber' },
          { label: 'Hot', value: hotCount, dotClass: 'dot-red' },
        ],
      },
      {
        id: 'sales-lead',
        title: 'Sales Lead',
        subtitle: 'High-intent & converted deals',
        value: salesLeadTotal,
        icon: 'briefcase',
        iconBgClass: 'dash-ico-emerald',
        href: '/leads',
        indicators: [
          { label: 'Hot', value: hotCount, dotClass: 'dot-amber' },
          { label: 'Converted', value: convertedCount, dotClass: 'dot-green' },
        ],
      },
      {
        id: 'rejected-leads',
        title: 'Rejected Leads',
        subtitle: 'Closed lost & disqualified',
        value: lostCount,
        icon: 'alertCircle',
        iconBgClass: 'dash-ico-amber',
        href: '/leads',
        indicators: [
          { label: 'Lost', value: lostCount, dotClass: 'dot-red' },
          { label: 'Contacted', value: contactedCount, dotClass: 'dot-blue' },
        ],
      },
      {
        id: 'all-leads',
        title: 'All Leads',
        subtitle: 'Total leads in CRM',
        value: leads.length,
        icon: 'users',
        iconBgClass: 'dash-ico-cyan',
        href: '/leads',
        indicators: [
          { label: 'Active', value: currentLeadTotal, dotClass: 'dot-blue' },
          { label: 'Converted', value: convertedCount, dotClass: 'dot-green' },
          { label: 'Lost', value: lostCount, dotClass: 'dot-red' },
        ],
      },
    ];

    const propertiesOverview: KpiCardConfig[] = [
      {
        id: 'all-properties',
        title: 'All Properties',
        subtitle: 'Total residential & commercial units',
        value: 64,
        icon: 'building',
        iconBgClass: 'dash-ico-violet',
        href: '/properties',
        indicators: [
          { label: 'Apartments', value: 32, dotClass: 'dot-blue' },
          { label: 'Villas', value: 14, dotClass: 'dot-green' },
          { label: 'Plots & Comm.', value: 18, dotClass: 'dot-amber' },
        ],
      },
      {
        id: 'active-properties',
        title: 'Active Properties',
        subtitle: 'Available inventory ready for visits',
        value: 48,
        icon: 'checkCircle',
        iconBgClass: 'dash-ico-teal',
        href: '/properties',
        indicators: [
          { label: 'For Sale', value: 35, dotClass: 'dot-green' },
          { label: 'For Rent', value: 13, dotClass: 'dot-blue' },
        ],
      },
    ];

    const activitiesManagement: KpiCardConfig[] = [
      {
        id: 'current-follow-up',
        title: 'Current Follow-up',
        subtitle: 'Callbacks & reminders scheduled',
        value: scale(7),
        icon: 'clock',
        iconBgClass: 'dash-ico-indigo',
        href: '/follow-ups',
        indicators: [
          { label: 'Due Today', value: scale(5), dotClass: 'dot-amber' },
          { label: 'Completed', value: scale(2), dotClass: 'dot-green' },
        ],
      },
      {
        id: 'current-site-visit',
        title: 'Current Site Visit',
        subtitle: 'Upcoming property walkthroughs',
        value: scale(4),
        icon: 'pin',
        iconBgClass: 'dash-ico-cyan',
        href: '/site-visits',
        indicators: [
          { label: 'Scheduled', value: scale(3), dotClass: 'dot-blue' },
          { label: 'In Progress', value: scale(1), dotClass: 'dot-amber' },
        ],
      },
      {
        id: 'total-site-visit',
        title: 'Total Site Visit',
        subtitle: 'All scheduled & completed visits',
        value: scale(12),
        icon: 'calendar',
        iconBgClass: 'dash-ico-violet',
        href: '/site-visits',
        indicators: [
          { label: 'Upcoming', value: scale(4), dotClass: 'dot-blue' },
          { label: 'Completed', value: scale(8), dotClass: 'dot-green' },
        ],
      },
      {
        id: 'total-site-visit-done',
        title: 'Total Site Visit Done',
        subtitle: 'Completed walkthroughs with feedback',
        value: scale(8),
        icon: 'checkCircle',
        iconBgClass: 'dash-ico-emerald',
        href: '/site-visits',
        indicators: [
          { label: 'Shortlisted', value: scale(5), dotClass: 'dot-green' },
          { label: 'Follow-up', value: scale(3), dotClass: 'dot-amber' },
        ],
      },
      {
        id: 'total-call-conversion',
        title: 'Total Call Conversion Call',
        subtitle: 'Calls converted to visits or deals',
        value: scale(6),
        icon: 'phone',
        iconBgClass: 'dash-ico-teal',
        href: '/leads',
        indicators: [
          { label: 'Connected', value: scale(14), dotClass: 'dot-blue' },
          { label: 'Converted', value: scale(6), dotClass: 'dot-green' },
        ],
      },
    ];

    return { leadsManagement, propertiesOverview, activitiesManagement };
  }, [leads, period]);

  const todayStr = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="dash-container">
      <div className="dash-scroll-page">
        {/* 1. Welcome & Period Filter Header */}
        <header className="dash-welcome-header">
          <div className="dash-welcome-left">
            <div className="dash-welcome-title-row">
              <h1 className="dash-welcome-title">Estate Admin Overview</h1>
            </div>
            <div className="dash-welcome-meta-bar">
              <span className="dash-meta-item">
                <Icon name="calendar" size={14} />
                {todayStr}
              </span>
              <span className="dash-meta-divider">•</span>
              <span className="dash-live-time">
                <span className="dash-live-time-dot" />
                {clock || 'Live'}
              </span>
            </div>
          </div>

          <div className="dash-welcome-right">
            <div className="dash-time-filter" role="tablist" aria-label="Time range">
              {RANGES.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={period === key}
                  className={`dash-filter-btn ${period === key ? 'active' : ''}`}
                  onClick={() => setPeriod(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* 2. Leads Management Category */}
        <section className="dash-cards-section">
          <SectionHeader
            icon="userPlus"
            title="Leads Management"
            subtitle="Live pipeline counts synced from your Leads module"
            tag={`${leads.length} Total`}
          />
          <div className="dash-cards-grid" style={{ marginTop: 12 }}>
            {categories.leadsManagement.map((card) => (
              <DashboardKpiCard key={card.id} card={card} onOpen={(href) => router.push(href)} />
            ))}
          </div>
        </section>

        {/* 3. Properties Overview Category */}
        <section className="dash-cards-section">
          <SectionHeader
            icon="building"
            title="Properties Overview"
            subtitle="Inventory across apartments, villas, plots, and commercial units"
          />
          <div className="dash-cards-grid" style={{ marginTop: 12 }}>
            {categories.propertiesOverview.map((card) => (
              <DashboardKpiCard key={card.id} card={card} onOpen={(href) => router.push(href)} />
            ))}
          </div>
        </section>

        {/* 4. Activities & Management Category */}
        <section className="dash-cards-section">
          <SectionHeader
            icon="clock"
            title="Activities & Management"
            subtitle="Follow-ups, site visits, and call conversion metrics"
          />
          <div className="dash-cards-grid" style={{ marginTop: 12 }}>
            {categories.activitiesManagement.map((card) => (
              <DashboardKpiCard key={card.id} card={card} onOpen={(href) => router.push(href)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
