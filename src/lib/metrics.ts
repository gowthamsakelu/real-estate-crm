import { isWonStage, type DealItem } from './deal-store';
import type { FollowUpItem } from './followup-store';
import { isoDate, shortDateTime } from './format';
import type { Lead } from './lead-store';
import type { SiteVisitItem } from './site-visit-store';

export type PeriodKey = 'today' | '1w' | '1m' | '6m' | 'year';

export const PERIOD_LABEL: Record<PeriodKey, string> = {
  today: 'Today',
  '1w': '1 Week',
  '1m': '1 Month',
  '6m': '6 Months',
  year: 'This Year',
};

/** First day of the period as YYYY-MM-DD. Every period ends today. */
export function periodStart(period: PeriodKey, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === '1w') d.setDate(d.getDate() - 6);
  if (period === '1m') d.setMonth(d.getMonth() - 1);
  if (period === '6m') d.setMonth(d.getMonth() - 6);
  if (period === 'year') d.setMonth(0, 1);
  return isoDate(d);
}

/** True when a stored date (ISO date or timestamp) falls between the start of the period and today. */
export function inPeriod(value: string | undefined, period: PeriodKey, now = new Date()): boolean {
  if (!value) return false;
  const day = value.length === 10 ? value : isoDate(new Date(value));
  return day >= periodStart(period, now) && day <= isoDate(now);
}

export const isOpenDeal = (d: DealItem) => !['closed_won', 'registered', 'lost'].includes(d.stage);
export const isWonDeal = (d: DealItem) => isWonStage(d.stage);
/** The day a won deal counts for. Older deals have no recorded day, so their expected closing date is used. */
export const wonOn = (d: DealItem) => d.closedOn || d.expectedCloseDate;
export const isOpenVisit = (v: SiteVisitItem) => v.status === 'Scheduled' || v.status === 'Confirmed';

export const sum = <T,>(list: T[], pick: (item: T) => number) => list.reduce((total, item) => total + (pick(item) || 0), 0);

export interface CrmAlert {
  id: string;
  kind: 'overdue' | 'due' | 'visit' | 'lead';
  icon: string;
  title: string;
  detail: string;
  href: string;
}

const ACTION: Record<FollowUpItem['type'], string> = { Call: 'Call', WhatsApp: 'WhatsApp', Email: 'Email', Meeting: 'Meet' };
const TYPE_ICON: Record<FollowUpItem['type'], string> = { Call: 'phone', WhatsApp: 'whatsapp', Email: 'mail', Meeting: 'users' };

/** What needs someone's attention now: late and due follow-ups, visits in the next two days, leads without an advisor. */
export function buildAlerts(leads: Lead[], visits: SiteVisitItem[], followUps: FollowUpItem[], now = new Date()): CrmAlert[] {
  const today = isoDate(now);
  const soon = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2));

  const followUpAlert = (f: FollowUpItem, kind: 'overdue' | 'due'): CrmAlert => ({
    id: `${kind}-${f.id}`,
    kind,
    icon: TYPE_ICON[f.type],
    title: `${ACTION[f.type]} ${f.buyerName}`,
    detail: `Due ${shortDateTime(f.dueDate, f.dueTime)}, ${f.project}`,
    href: `/follow-ups?selected=${encodeURIComponent(f.id)}`,
  });

  return [
    ...followUps.filter((f) => f.bucket === 'overdue').map((f) => followUpAlert(f, 'overdue')),
    ...followUps.filter((f) => f.bucket === 'today').map((f) => followUpAlert(f, 'due')),
    ...visits
      .filter((v) => isOpenVisit(v) && v.visitDate >= today && v.visitDate <= soon)
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate))
      .map((v): CrmAlert => ({
        id: `visit-${v.id}-${v.visitDate}`,
        kind: 'visit',
        icon: 'pin',
        title: `Site visit with ${v.buyerName}`,
        detail: `${shortDateTime(v.visitDate, v.visitTime)}, ${v.projectOrUnit}`,
        href: `/site-visits?selected=${encodeURIComponent(v.id)}`,
      })),
    ...leads
      .filter((l) => l.status === 'new' && !l.assignedToName)
      .map((l): CrmAlert => ({
        id: `lead-${l.id}`,
        kind: 'lead',
        icon: 'userPlus',
        title: `Assign ${l.name}`,
        detail: `New lead from ${l.source || 'an unknown source'}, no advisor yet`,
        href: `/leads?selected=${encodeURIComponent(l.id)}`,
      })),
  ];
}
