'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { FigureTable, PeriodFilter } from '@/components/shared/Figures';
import { DetailCard, StatRow } from '@/components/shared/PageUi';
import { useStoreVersion } from '@/components/shared/useStoreVersion';
import { readDeals } from '@/lib/deal-store';
import { moneyShort, readLeads } from '@/lib/lead-store';
import { inPeriod, isOpenDeal, isWonDeal, sum, wonOn, type PeriodKey } from '@/lib/metrics';
import { readProperties } from '@/lib/property-store';
import { readVisits } from '@/lib/site-visit-store';

const PERIODS: PeriodKey[] = ['1w', '1m', '6m', 'year'];
const NO_ADVISOR = 'Unassigned';

const unique = (names: string[]) => [...new Set(names.filter(Boolean))];

export default function ReportsPage() {
  const { setHeaderLine } = useShell();
  const version = useStoreVersion();
  const [period, setPeriod] = useState<PeriodKey>('1m');

  useEffect(() => {
    setHeaderLine('From your CRM records');
    return () => setHeaderLine('');
  }, [setHeaderLine]);

  const report = useMemo(() => {
    if (!version) return null;
    const allLeads = readLeads();
    const allDeals = readDeals();
    const properties = readProperties();
    const leads = allLeads.filter((l) => inPeriod(l.createdAt, period));
    const visits = readVisits().filter((v) => v.status === 'Completed' && inPeriod(v.visitDate, period));
    const won = allDeals.filter((d) => isWonDeal(d) && inPeriod(wonOn(d), period));
    const openDeals = allDeals.filter(isOpenDeal);
    const openLeads = allLeads.filter((l) => l.status !== 'converted' && l.status !== 'lost');

    const sources = unique([...leads.map((l) => l.source), ...visits.map((v) => v.leadSource), ...won.map((d) => d.source)])
      .map((source) => {
        const fromSource = leads.filter((l) => l.source === source);
        return {
          name: source,
          cells: [
            fromSource.length,
            fromSource.filter((l) => l.status === 'converted').length,
            visits.filter((v) => v.leadSource === source).length,
            won.filter((d) => d.source === source).length,
          ],
        };
      })
      .sort((a, b) => b.cells[0] - a.cells[0] || a.name.localeCompare(b.name));

    const advisors = unique([...openLeads.map((l) => l.assignedToName || NO_ADVISOR), ...visits.map((v) => v.assignedAgent), ...allDeals.map((d) => d.advisorName)])
      .map((name) => {
        const theirDeals = openDeals.filter((d) => d.advisorName === name);
        return {
          name,
          pipeline: sum(theirDeals, (d) => d.dealValue),
          cells: [
            openLeads.filter((l) => (l.assignedToName || NO_ADVISOR) === name).length,
            visits.filter((v) => v.assignedAgent === name).length,
            theirDeals.length,
            moneyShort(sum(theirDeals, (d) => d.dealValue)),
            won.filter((d) => d.advisorName === name).length,
          ],
        };
      })
      .sort((a, b) => b.pipeline - a.pipeline || a.name.localeCompare(b.name));

    const types = unique([...properties.map((p) => p.propertyType), ...openLeads.map((l) => l.propertyType)]).map((type) => ({
      name: type,
      cells: [
        properties.filter((p) => p.propertyType === type && p.status === 'active').length,
        properties.filter((p) => p.propertyType === type && p.status === 'draft').length,
        openLeads.filter((l) => l.propertyType === type).length,
      ],
    }));

    return { leads, visits, won, sources, advisors, types };
  }, [version, period]);

  return (
    <div className="dash-container">
      <div className="dash-scroll-page">
        <header className="dash-welcome-header">
          <div className="dash-welcome-left">
            <h1 className="dash-welcome-title">Reports</h1>
            <p className="dash-welcome-msg">Counted from the records in this CRM</p>
          </div>
          <PeriodFilter periods={PERIODS} value={period} onChange={setPeriod} />
        </header>

        {!report ? (
          <div aria-busy="true" aria-label="Loading reports">
            <div className="skel" style={{ height: 74, marginBottom: 20 }} />
            <div className="skel" style={{ height: 280 }} />
          </div>
        ) : (
          <>
            <StatRow
              cards={[
                { label: 'New leads', value: String(report.leads.length) },
                { label: 'Site visits completed', value: String(report.visits.length) },
                { label: 'Value of won deals', value: moneyShort(sum(report.won, (d) => d.dealValue)) },
                { label: 'Brokerage on won deals', value: moneyShort(sum(report.won, (d) => d.commissionAmount)) },
              ]}
            />

            <DetailCard heading="h2" icon="chart" title="Lead sources">
              <FigureTable
                caption="Leads, conversions, visits and won deals for each lead source"
                columns={['Source', 'New leads', 'Converted', 'Visits completed', 'Deals won']}
                rows={report.sources}
                empty="No leads, visits or won deals in this period."
              />
            </DetailCard>

            <DetailCard heading="h2" icon="users" title="Advisors">
              <FigureTable
                caption="Open leads, visits and deals for each advisor"
                columns={['Advisor', 'Open leads', 'Visits completed', 'Open deals', 'Open deal value', 'Deals won']}
                rows={report.advisors}
                empty="No advisor has any records yet."
              />
              <p className="figure-note">Open leads and open deals are as of today. Visits and won deals are for the selected period.</p>
            </DetailCard>

            <DetailCard heading="h2" icon="building" title="Properties and demand">
              <FigureTable
                caption="Listings and open leads for each property type"
                columns={['Property type', 'Active listings', 'Drafts', 'Open leads']}
                rows={report.types}
                empty="No properties or leads yet."
              />
              <p className="figure-note">As of today.</p>
            </DetailCard>
          </>
        )}
      </div>
    </div>
  );
}
