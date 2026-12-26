import { DEAL_STAGE_MAP, readDeals } from './deal-store';
import { budgetText, moneyShort, readLeads } from './lead-store';
import { shortDateTime } from './format';
import { readProjects } from './project-store';
import { readProperties } from './property-store';
import { readVisits } from './site-visit-store';

export interface RecordHit {
  id: string;
  title: string;
  sub: string;
  href: string;
}

export interface RecordGroup {
  label: string;
  icon: string;
  hits: RecordHit[];
}

const PER_GROUP = 4;

/** Searches every record store at once. Used by the search box in the top header. */
export function searchRecords(query: string): RecordGroup[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const digits = needle.replace(/\D+/g, '');
  const matches = (...fields: (string | undefined)[]) => {
    const hay = fields.filter(Boolean).join(' ').toLowerCase();
    return hay.includes(needle) || (digits.length >= 4 && hay.replace(/\D+/g, '').includes(digits));
  };
  const href = (page: string, id: string) => `/${page}?selected=${encodeURIComponent(id)}`;

  const groups: RecordGroup[] = [
    {
      label: 'Leads',
      icon: 'userPlus',
      hits: readLeads()
        .filter((l) => matches(l.id, l.name, l.phone, l.email, l.city, l.preferredLocation))
        .map((l) => ({ id: l.id, title: l.name, sub: `${l.configuration} ${l.propertyType}, ${budgetText(l)}`.trim(), href: href('leads', l.id) })),
    },
    {
      label: 'Deals',
      icon: 'briefcase',
      hits: readDeals()
        .filter((d) => matches(d.id, d.title, d.clientName, d.clientPhone, d.projectName, d.location))
        .map((d) => ({ id: d.id, title: d.title, sub: `${d.clientName}, ${DEAL_STAGE_MAP[d.stage].label}`, href: href('deals', d.id) })),
    },
    {
      label: 'Site visits',
      icon: 'pin',
      hits: readVisits()
        .filter((v) => matches(v.id, v.buyerName, v.buyerPhone, v.projectOrUnit, v.location))
        .map((v) => ({ id: v.id, title: v.buyerName, sub: `${shortDateTime(v.visitDate, v.visitTime)}, ${v.projectOrUnit}`, href: href('site-visits', v.id) })),
    },
    {
      label: 'Properties',
      icon: 'building',
      hits: readProperties()
        .filter((p) => matches(p.id, p.name, p.project, p.location, p.city, p.reraId))
        .map((p) => ({ id: p.id, title: p.name, sub: `${p.location}, ${moneyShort(p.price)}`, href: href('properties', p.id) })),
    },
    {
      label: 'Projects',
      icon: 'layers',
      hits: readProjects()
        .filter((p) => matches(p.id, p.name, p.developer, p.location, p.reraId))
        .map((p) => ({ id: p.id, title: p.name, sub: `${p.developer}, ${p.location}`, href: href('projects', p.id) })),
    },
  ];

  return groups.map((g) => ({ ...g, hits: g.hits.slice(0, PER_GROUP) })).filter((g) => g.hits.length);
}
