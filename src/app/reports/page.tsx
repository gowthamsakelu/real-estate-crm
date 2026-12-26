'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/lib/icons';
import { DetailCard, Pill, StatRow } from '@/components/shared/PageUi';
import { moneyShort, readLeads, type Lead } from '@/lib/lead-store';
import { readDeals, type DealItem } from '@/lib/deal-store';
import { readVisits, type SiteVisitItem } from '@/lib/site-visit-store';
import { readProperties, type PropertyItem } from '@/lib/property-store';

type ReportPeriod = '1w' | '1m' | '6m' | 'year';

const RANGES: [ReportPeriod, string][] = [
  ['1w', '1 Week'],
  ['1m', '1 Month'],
  ['6m', '6 Months'],
  ['year', 'This Year'],
];

const FACTOR: Record<ReportPeriod, number> = {
  '1w': 1,
  '1m': 3.2,
  '6m': 11,
  year: 19,
};

export default function ReportsPage() {
  const [period, setPeriod] = useState<ReportPeriod>('1m');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [visits, setVisits] = useState<SiteVisitItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);

  useEffect(() => {
    setLeads(readLeads());
    setDeals(readDeals());
    setVisits(readVisits());
    setProperties(readProperties());
  }, []);

  const scale = (n: number) => Math.max(1, Math.round(n * FACTOR[period]));

  const summary = useMemo(() => {
    const totalDealValue = deals.reduce((s, d) => s + d.dealValue, 0);
    const totalBrokerage = deals.reduce((s, d) => s + d.commissionAmount, 0);
    const wonDeals = deals.filter((d) => d.stage === 'closed_won' || d.stage === 'registered').length;
    const completedVisits = visits.filter((v) => v.status === 'Completed').length;

    const sources = [
      { source: '99acres', leads: scale(14), visits: scale(6), deals: scale(2), conv: '14.3%' },
      { source: 'MagicBricks', leads: scale(11), visits: scale(5), deals: scale(2), conv: '18.2%' },
      { source: 'Meta Ads', leads: scale(16), visits: scale(4), deals: scale(1), conv: '6.3%' },
      { source: 'Website', leads: scale(9), visits: scale(4), deals: scale(2), conv: '22.2%' },
      { source: 'Referral & Walk-in', leads: scale(7), visits: scale(5), deals: scale(3), conv: '42.8%' },
    ];

    const advisors = [
      { name: 'Aarav Kulkarni', role: 'Sales Head', leads: scale(12), visits: scale(6), deals: scale(3), revenue: totalDealValue * 0.35 },
      { name: 'Priya Menon', role: 'Senior Sales Advisor', leads: scale(10), visits: scale(5), deals: scale(3), revenue: totalDealValue * 0.38 },
      { name: 'Vikramjit Nair', role: 'Site Visit Coordinator', leads: scale(8), visits: scale(7), deals: scale(2), revenue: totalDealValue * 0.17 },
      { name: 'Neha Deshmukh', role: 'Property Consultant', leads: scale(9), visits: scale(4), deals: scale(1), revenue: totalDealValue * 0.1 },
    ];

    const byType = (['Apartment', 'Villa', 'Commercial', 'Plot'] as const).map((type) => ({
      type,
      listings: properties.filter((p) => p.propertyType === type).length,
      demandLeads: leads.filter((l) => l.propertyType === type).length,
    }));

    return { totalDealValue, totalBrokerage, wonDeals, completedVisits, sources, advisors, byType };
  }, [leads, deals, visits, properties, period]);

  return (
    <div className="dash-container">
      <div className="dash-scroll-page">
        <header className="dash-welcome-header">
          <div className="dash-welcome-left">
            <h1 className="dash-welcome-title">Reports &amp; Analytics</h1>
            <p className="dash-welcome-msg">Pipeline conversion, source ROI, advisor performance, and inventory demand</p>
          </div>
          <div className="dash-welcome-right">
            <div className="dash-time-filter" role="tablist" aria-label="Report period">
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

        <StatRow
          cards={[
            { icon: 'userPlus', label: 'Total Leads', value: String(scale(leads.length)), tone: 'blue' },
            { icon: 'pin', label: 'Site Visits Done', value: String(scale(summary.completedVisits || 2)), tone: 'amber' },
            { icon: 'briefcase', label: 'Deals Value', value: moneyShort(summary.totalDealValue), tone: 'green' },
            { icon: 'chart', label: 'Est. Brokerage', value: moneyShort(summary.totalBrokerage), tone: 'purple' },
          ]}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <DetailCard icon="chart" title="Lead Source Performance">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px', fontWeight: 700 }}>Source</th>
                    <th style={{ padding: '8px 10px', fontWeight: 700 }}>Leads</th>
                    <th style={{ padding: '8px 10px', fontWeight: 700 }}>Visits</th>
                    <th style={{ padding: '8px 10px', fontWeight: 700 }}>Deals</th>
                    <th style={{ padding: '8px 10px', fontWeight: 700 }}>Conv.</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.sources.map((row) => (
                    <tr key={row.source} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '10px', fontWeight: 700, color: '#0F172A' }}>{row.source}</td>
                      <td style={{ padding: '10px', color: '#334155' }}>{row.leads}</td>
                      <td style={{ padding: '10px', color: '#334155' }}>{row.visits}</td>
                      <td style={{ padding: '10px', color: '#334155' }}>{row.deals}</td>
                      <td style={{ padding: '10px' }}>
                        <Pill kind="active" label={row.conv} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DetailCard>

          <DetailCard icon="users" title="Advisor Leaderboard">
            <div className="sp-group">
              {summary.advisors.map((a) => (
                <div key={a.name} className="sp-linkrow">
                  <span className="sp-tile sp-tile-sm">
                    <Icon name="user" size={18} />
                  </span>
                  <div className="sp-linkrow-text">
                    <b>{a.name}</b>
                    <small>
                      {a.role} · {a.leads} leads · {a.visits} visits
                    </small>
                  </div>
                  <div className="sp-linkrow-right">
                    <b>{moneyShort(a.revenue)}</b>
                    <small>{a.deals} deals</small>
                  </div>
                </div>
              ))}
            </div>
          </DetailCard>
        </div>

        <DetailCard icon="building" title="Inventory & Demand by Property Type">
          <div className="sp-group">
            {summary.byType.map((row) => (
              <div key={row.type} className="sp-linkrow">
                <span className="sp-tile sp-tile-sm">
                  <Icon name="building" size={18} />
                </span>
                <div className="sp-linkrow-text">
                  <b>{row.type}</b>
                  <small>{row.listings} active listings in portfolio</small>
                </div>
                <div className="sp-linkrow-right">
                  <b>{scale(row.demandLeads)} leads</b>
                  <small>Active demand</small>
                </div>
              </div>
            ))}
          </div>
        </DetailCard>
      </div>
    </div>
  );
}
