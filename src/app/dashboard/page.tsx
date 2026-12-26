'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useShell } from '@/components/shared/AppShell';
import { BarList, PeriodFilter } from '@/components/shared/Figures';
import { DetailCard, Pill, RecordList, StatRow } from '@/components/shared/PageUi';
import { useStoreVersion } from '@/components/shared/useStoreVersion';
import { DEAL_STAGES, readDeals } from '@/lib/deal-store';
import { readFollowUpItems } from '@/lib/followup-store';
import { isoDate, shortDateTime } from '@/lib/format';
import { moneyShort, plural, readLeads, STAGES } from '@/lib/lead-store';
import { buildAlerts, inPeriod, isOpenDeal, isOpenVisit, isWonDeal, sum, wonOn, type CrmAlert, type PeriodKey } from '@/lib/metrics';
import { readProperties } from '@/lib/property-store';
import { readVisits, VISIT_STATUS_PILL } from '@/lib/site-visit-store';

const PERIODS: PeriodKey[] = ['today', '1w', '1m', '6m', 'year'];
const PROPERTY_TYPES = ['Apartment', 'Villa', 'Penthouse', 'Commercial', 'Plot'] as const;
const ALERTS_SHOWN = 6;

const ALERT_PILL: Record<CrmAlert['kind'], { kind: string; label: string }> = {
  overdue: { kind: 'hot', label: 'Overdue' },
  due: { kind: 'warm', label: 'Due' },
  visit: { kind: 'scheduled', label: 'Visit' },
  lead: { kind: 'new', label: 'New lead' },
};

/** deals/page.tsx shows loan processing inside its Agreement tab. */
const dealTab = (stage: string) => (stage === 'loan_processing' ? 'agreement' : stage);

export default function DashboardPage() {
  const { setHeaderLine } = useShell();
  const version = useStoreVersion();
  const [period, setPeriod] = useState<PeriodKey>('1m');

  const data = useMemo(() => {
    if (!version) return null;
    return { leads: readLeads(), deals: readDeals(), visits: readVisits(), followUps: readFollowUpItems(), properties: readProperties() };
  }, [version]);

  const today = version ? new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  useEffect(() => {
    setHeaderLine(today);
    return () => setHeaderLine('');
  }, [today, setHeaderLine]);

  if (!data) {
    return (
      <div className="dash-container" aria-busy="true" aria-label="Loading dashboard">
        <div className="dash-scroll-page">
          <div className="skel" style={{ height: 40, width: 220 }} />
          <div className="skel" style={{ height: 74 }} />
          <div className="skel" style={{ height: 320 }} />
        </div>
      </div>
    );
  }

  const { leads, deals, visits, followUps, properties } = data;
  const alerts = buildAlerts(leads, visits, followUps);
  const wonDeals = deals.filter((d) => isWonDeal(d) && inPeriod(wonOn(d), period));
  const openDeals = deals.filter(isOpenDeal);
  const upcoming = visits
    .filter((v) => isOpenVisit(v) && v.visitDate >= isoDate(new Date()))
    .sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  const openLeads = leads.filter((l) => l.status !== 'converted' && l.status !== 'lost').length;

  return (
    <div className="dash-container">
      <div className="dash-scroll-page">
        <header className="dash-welcome-header">
          <div className="dash-welcome-left">
            <h1 className="dash-welcome-title">Overview</h1>
            <p className="dash-welcome-msg">{today}</p>
          </div>
          <PeriodFilter periods={PERIODS} value={period} onChange={setPeriod} />
        </header>

        <StatRow
          cards={[
            { label: 'New leads', value: String(leads.filter((l) => inPeriod(l.createdAt, period)).length) },
            { label: 'Site visits completed', value: String(visits.filter((v) => v.status === 'Completed' && inPeriod(v.visitDate, period)).length) },
            { label: 'Deals won', value: String(wonDeals.length) },
            { label: 'Value of won deals', value: moneyShort(sum(wonDeals, (d) => d.dealValue)) },
          ]}
        />

        <div className="dash-columns">
          <div className="dash-column">
            <DetailCard
              heading="h2"
              icon="bell"
              title="Needs attention"
              right={
                <Link className="dash-link-btn" href="/follow-ups">
                  All follow-ups
                </Link>
              }
            >
              <RecordList
                empty="Nothing needs attention right now."
                rows={alerts.slice(0, ALERTS_SHOWN).map((a) => ({
                  id: a.id,
                  icon: a.icon,
                  title: a.title,
                  sub: a.detail,
                  href: a.href,
                  right: <Pill kind={ALERT_PILL[a.kind].kind} label={ALERT_PILL[a.kind].label} />,
                }))}
              />
              {alerts.length > ALERTS_SHOWN && <p className="dash-more">{alerts.length - ALERTS_SHOWN} more in notifications</p>}
            </DetailCard>

            <DetailCard
              heading="h2"
              icon="pin"
              title="Upcoming site visits"
              right={
                <Link className="dash-link-btn" href="/calendar">
                  Open calendar
                </Link>
              }
            >
              <RecordList
                empty="No site visits are scheduled."
                rows={upcoming.slice(0, 5).map((v) => ({
                  id: v.id,
                  icon: 'pin',
                  title: v.buyerName,
                  sub: `${shortDateTime(v.visitDate, v.visitTime)}, ${v.projectOrUnit}`,
                  note: `With ${v.assignedAgent}`,
                  href: `/site-visits?selected=${encodeURIComponent(v.id)}`,
                  right: <Pill kind={VISIT_STATUS_PILL[v.status]} label={v.status} />,
                }))}
              />
            </DetailCard>
          </div>

          <div className="dash-column">
            <DetailCard heading="h2" icon="userPlus" title="Leads by stage" right={<span className="dash-total">{plural(openLeads, 'open lead')}</span>}>
              <BarList rows={STAGES.map((s) => ({ key: s.key, label: s.label, count: leads.filter((l) => l.status === s.key).length, href: `/leads?tab=${s.key}` }))} />
            </DetailCard>

            <DetailCard
              heading="h2"
              icon="briefcase"
              title="Open deals"
              right={<span className="dash-total">{moneyShort(sum(openDeals, (d) => d.dealValue))}</span>}
            >
              <BarList
                rows={DEAL_STAGES.filter((s) => !['registered', 'closed_won', 'lost'].includes(s.key)).map((s) => {
                  const inStage = openDeals.filter((d) => d.stage === s.key);
                  return {
                    key: s.key,
                    label: s.label,
                    count: inStage.length,
                    value: inStage.length ? moneyShort(sum(inStage, (d) => d.dealValue)) : undefined,
                    href: `/deals?tab=${dealTab(s.key)}`,
                  };
                })}
              />
            </DetailCard>

            <DetailCard
              heading="h2"
              icon="building"
              title="Properties"
              right={<span className="dash-total">{`${properties.filter((p) => p.status === 'active').length} active, ${properties.filter((p) => p.status === 'draft').length} draft`}</span>}
            >
              <BarList
                rows={PROPERTY_TYPES.map((type) => ({
                  key: type,
                  label: type,
                  count: properties.filter((p) => p.propertyType === type).length,
                  href: `/properties?type=${type}`,
                })).filter((r) => r.count > 0)}
              />
            </DetailCard>
          </div>
        </div>
      </div>
    </div>
  );
}
