import { emitStoreChange } from './store-events';

export type LeadStage = 'new' | 'contacted' | 'site_visit' | 'warm' | 'hot' | 'converted' | 'lost';

export interface JourneyStep {
  date: string;
  time: string;
  type: 'call' | 'whatsapp' | 'email' | 'followup' | 'cc' | 'note';
  iconBg: string;
  title: string;
  desc: string;
  author: string;
  _id?: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  source: string;
  status: LeadStage;
  interestType: string;
  propertyType: string;
  configuration: string;
  preferredLocation: string;
  budgetMin: number | null;
  budgetMax: number | null;
  timeline: string;
  assignedToId: string;
  assignedToName: string;
  notes: string;
  mustHaves: string[];
  createdAt: string;
  flow: JourneyStep[];
}

export const STAGES: { key: LeadStage; label: string; pill: string }[] = [
  { key: 'new', label: 'New', pill: 'new' },
  { key: 'contacted', label: 'Contacted', pill: 'ongoing' },
  { key: 'site_visit', label: 'Site Visit', pill: 'scheduled' },
  { key: 'warm', label: 'Warm', pill: 'warm' },
  { key: 'hot', label: 'Hot', pill: 'hot' },
  { key: 'converted', label: 'Converted', pill: 'converted' },
  { key: 'lost', label: 'Lost', pill: 'draft' },
];

export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<LeadStage, { key: LeadStage; label: string; pill: string }>;

export const initials = (name: string) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter((n) => /[\p{L}\p{N}]/u.test(n))
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';

export const phoneKey = (p: string) => {
  const d = String(p || '').replace(/\D+/g, '');
  return d.length > 10 ? d.slice(-10) : d;
};

export const money = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const moneyShort = (n: number) => {
  const v = Number(n || 0);
  if (v >= 1e7) return `₹${+(v / 1e7).toFixed(2)}Cr`;
  if (v >= 1e5) return `₹${+(v / 1e5).toFixed(2)}L`;
  return money(v);
};

export const budgetText = (l: Pick<Lead, 'budgetMin' | 'budgetMax'>) => {
  const min = Number(l.budgetMin || 0);
  const max = Number(l.budgetMax || 0);
  if (min && max && min !== max) return `${moneyShort(min)} – ${moneyShort(max)}`;
  if (max || min) return moneyShort(max || min);
  return '—';
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const STORAGE_KEY = 'estate_crm_leads_v1';
const FOLLOWUP_KEY = 'estate_crm_lead_followups_v1';

export const DEMO_LEADS: Lead[] = [
  {
    id: 'LD-1042',
    name: 'Siddharth Kapoor',
    phone: '+91 98201 44512',
    email: 'siddharth.kapoor@gmail.com',
    city: 'Mumbai',
    source: '99acres',
    status: 'hot',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '3 BHK',
    preferredLocation: 'Bandra West, Mumbai',
    budgetMin: 42000000,
    budgetMax: 50000000,
    timeline: 'Within 1 month',
    assignedToId: 'st-1',
    assignedToName: 'Aarav Kulkarni',
    notes: 'Looking for a sea-facing or quiet lane 3 BHK with 2 covered car parks and modern clubhouse.',
    mustHaves: ['2 Covered Parking', 'Vastu Compliant', 'Clubhouse & Gym', 'Ready to Move'],
    createdAt: '2026-12-21T10:30:00',
    flow: [
      { date: '22 Dec', time: '04:15 PM', type: 'call', iconBg: 'icon-green', title: 'Called: Connected', desc: 'Shortlisted 2 towers off Pali Hill. Requested site visit this Saturday at 11 AM.', author: 'By Aarav Kulkarni' },
      { date: '21 Dec', time: '10:35 AM', type: 'whatsapp', iconBg: 'icon-green', title: 'Brochure Shared', desc: 'Sent floor plans and price sheet for Bayview Residences & Pali Crest.', author: 'By Aarav Kulkarni' },
    ],
  },
  {
    id: 'LD-1041',
    name: 'Ananya Sharma',
    phone: '+91 98118 77320',
    email: 'ananya.s@outlook.com',
    city: 'Bengaluru',
    source: 'MagicBricks',
    status: 'site_visit',
    interestType: 'Buy',
    propertyType: 'Villa',
    configuration: '4 BHK',
    preferredLocation: 'Whitefield, Bengaluru',
    budgetMin: 28000000,
    budgetMax: 35000000,
    timeline: '1 - 3 months',
    assignedToId: 'st-3',
    assignedToName: 'Vikramjit Nair',
    notes: 'Relocating from Delhi. Prefers gated villa community near international schools.',
    mustHaves: ['Gated Community', 'Private Garden', 'Near International School'],
    createdAt: '2026-12-20T14:10:00',
    flow: [
      { date: '23 Dec', time: '11:00 AM', type: 'followup', iconBg: 'icon-blue', title: 'Site Visit Scheduled', desc: 'Confirmed visit to Palm Meadows & Prestige Glenwood.', author: 'By Vikramjit Nair' },
    ],
  },
  {
    id: 'LD-1040',
    name: 'Rajeshwari Enterprises',
    phone: '+91 98331 66090',
    email: 'ops@rajeshwarient.in',
    city: 'Mumbai',
    source: 'Referral',
    status: 'warm',
    interestType: 'Rent',
    propertyType: 'Commercial',
    configuration: '2,800 sq.ft',
    preferredLocation: 'BKC, Mumbai',
    budgetMin: 450000,
    budgetMax: 600000,
    timeline: 'Immediate',
    assignedToId: 'st-4',
    assignedToName: 'Priya Menon',
    notes: 'Warm shell or furnished Grade-A office space for 35-seat finance advisory team.',
    mustHaves: ['Grade-A Building', 'Metro Connectivity', '100% Power Backup'],
    createdAt: '2026-12-19T09:45:00',
    flow: [
      { date: '20 Dec', time: '02:00 PM', type: 'email', iconBg: 'icon-blue', title: 'Proposal Sent', desc: 'Shared 3 commercial lease options with CAM & lock-in terms.', author: 'By Priya Menon' },
    ],
  },
  {
    id: 'LD-1039',
    name: 'Karanveer Singh',
    phone: '+91 97650 19822',
    email: 'karanveer.singh@gmail.com',
    city: 'Pune',
    source: 'Meta Ads',
    status: 'new',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '2 BHK',
    preferredLocation: 'Wakad, Pune',
    budgetMin: 8500000,
    budgetMax: 10500000,
    timeline: '3 - 6 months',
    assignedToId: '',
    assignedToName: '',
    notes: 'First-time homebuyer looking near Hinjewadi IT Park with good rental yield.',
    mustHaves: ['Balcony View', 'Covered Parking', 'RERA Registered'],
    createdAt: '2026-12-24T17:20:00',
    flow: [],
  },
  {
    id: 'LD-1038',
    name: 'Dr. Meera & Vivek Rao',
    phone: '+91 98452 30911',
    email: 'meera.rao@clinic.in',
    city: 'Mumbai',
    source: 'Website',
    status: 'contacted',
    interestType: 'Invest',
    propertyType: 'Plot',
    configuration: '4,500 sq.ft',
    preferredLocation: 'Lonavala / Pawna',
    budgetMin: 14000000,
    budgetMax: 18000000,
    timeline: '1 - 3 months',
    assignedToId: 'st-2',
    assignedToName: 'Neha Deshmukh',
    notes: 'Weekend second-home NA plot with clear title and gated boundary.',
    mustHaves: ['Clear NA Title', 'Road Access', 'Water & Electricity'],
    createdAt: '2026-12-18T16:05:00',
    flow: [
      { date: '19 Dec', time: '05:30 PM', type: 'call', iconBg: 'icon-green', title: 'Called: Connected', desc: 'Explained NA plot inventory near Pawna Lake; sending drone video.', author: 'By Neha Deshmukh' },
    ],
  },
  {
    id: 'LD-1037',
    name: 'Devika Malhotra',
    phone: '+91 98207 55109',
    email: 'devika.m@gmail.com',
    city: 'Mumbai',
    source: 'Walk-in',
    status: 'converted',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '4 BHK',
    preferredLocation: 'Worli Sea Face, Mumbai',
    budgetMin: 75000000,
    budgetMax: 85000000,
    timeline: 'Immediate',
    assignedToId: 'st-4',
    assignedToName: 'Priya Menon',
    notes: 'Token amount paid for 34th floor residence. Agreement registration scheduled.',
    mustHaves: ['Sea View', '3 Car Parks', 'Private Lift Lobby'],
    createdAt: '2026-12-10T11:00:00',
    flow: [
      { date: '22 Dec', time: '06:00 PM', type: 'note', iconBg: 'icon-blue', title: 'Booking Confirmed', desc: 'Token cheque received; legal team preparing Agreement for Sale.', author: 'By Priya Menon' },
    ],
  },
];

export function readLeads(): Lead[] {
  if (typeof window === 'undefined') return DEMO_LEADS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_LEADS);
}

export function writeLeads(list: Lead[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

interface StoredFollowUp {
  leadId: string;
  phone: string;
  step: JourneyStep;
}

function readFollowUps(): StoredFollowUp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FOLLOWUP_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeFollowUps(list: StoredFollowUp[]) {
  try {
    localStorage.setItem(FOLLOWUP_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export function saveLead(payload: Omit<Lead, 'id' | 'createdAt' | 'flow' | 'assignedToId' | 'assignedToName'>, opts?: { mode?: 'add' | 'edit'; id?: string }): Lead {
  const list = readLeads();
  if (opts?.mode === 'edit' && opts.id) {
    const idx = list.findIndex((x) => x.id === opts.id);
    if (idx === -1) throw new Error('Lead not found.');
    const updated: Lead = { ...list[idx], ...payload };
    list[idx] = updated;
    writeLeads(list);
    return updated;
  }
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 1000);
  const nextNum = Math.max(1042, ...nums) + 1;
  const created: Lead = {
    ...payload,
    id: `LD-${nextNum}`,
    assignedToId: '',
    assignedToName: '',
    createdAt: new Date().toISOString(),
    flow: [
      {
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        type: 'note',
        iconBg: 'icon-blue',
        title: 'Lead Created',
        desc: `${payload.name || 'New lead'} added${payload.source ? ` via ${payload.source}` : ''}.`,
        author: 'By Estate Admin',
      },
    ],
  };
  writeLeads([created, ...list]);
  return created;
}

export function patchLead(id: string, patch: Partial<Lead>): Lead | null {
  const list = readLeads();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  writeLeads(list);
  return list[idx];
}

export function removeLead(id: string) {
  writeLeads(readLeads().filter((x) => x.id !== id));
}

const TYPE_META = {
  follow_up: { type: 'followup' as const, iconBg: 'icon-blue', title: 'Follow-up scheduled' },
  called: { type: 'call' as const, iconBg: 'icon-green', title: 'Called' },
  cc: { type: 'cc' as const, iconBg: 'icon-blue', title: 'CC' },
};

export function addLeadFollowUp(
  lead: Lead,
  entry: { type: 'follow_up' | 'called' | 'cc'; date: string; time: string; comment: string; outcome: string | null }
): JourneyStep {
  const meta = TYPE_META[entry.type] || TYPE_META.follow_up;
  const d = new Date(`${entry.date}T${entry.time}:00`);
  const step: JourneyStep = {
    _id: `fu-${Date.now()}`,
    date: isNaN(d.getTime()) ? entry.date : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    time: isNaN(d.getTime()) ? entry.time : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    type: meta.type,
    iconBg: meta.iconBg,
    title: entry.type === 'called' && entry.outcome ? `Called: ${entry.outcome}` : meta.title,
    desc: entry.comment || 'No comment added.',
    author: 'By Estate Admin',
  };
  const all = readFollowUps();
  all.unshift({ leadId: lead.id, phone: phoneKey(lead.phone), step });
  writeFollowUps(all);
  return step;
}

export function addLeadNote(lead: Lead, text: string): JourneyStep {
  const now = new Date();
  const step: JourneyStep = {
    _id: `note-${Date.now()}`,
    date: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    type: 'note',
    iconBg: 'icon-blue',
    title: 'Quick Note',
    desc: text.trim(),
    author: 'By Estate Admin',
  };
  const all = readFollowUps();
  all.unshift({ leadId: lead.id, phone: phoneKey(lead.phone), step });
  writeFollowUps(all);
  return step;
}

export interface MatchedProperty {
  id: string;
  title: string;
  project: string;
  location: string;
  interestType: string;
  propertyType: string;
  configuration: string;
  price: number;
  area: string;
  possession: string;
  amenities: string[];
  matchScore: number;
  reasons: string[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  developer: string;
  location: string;
  reraId: string;
  configurations: string;
  startingPrice: number;
  possession: string;
  status: 'Ready to Move' | 'Under Construction' | 'New Launch';
}

const PORTFOLIO_PROPERTIES: Omit<MatchedProperty, 'matchScore' | 'reasons'>[] = [
  {
    id: 'PR-201',
    title: 'Bayview Residences · 14th Floor',
    project: 'Bayview Residences',
    location: 'Bandra West, Mumbai',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '3 BHK',
    price: 46500000,
    area: '1,680 sq.ft',
    possession: 'Ready to Move',
    amenities: ['2 Covered Parking', 'Vastu Compliant', 'Clubhouse & Gym', 'Sea View'],
  },
  {
    id: 'PR-202',
    title: 'Pali Crest Sky Suites',
    project: 'Pali Crest',
    location: 'Bandra West, Mumbai',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '3 BHK',
    price: 49000000,
    area: '1,820 sq.ft',
    possession: 'Ready to Move',
    amenities: ['2 Covered Parking', 'Clubhouse & Gym', 'Ready to Move'],
  },
  {
    id: 'PR-203',
    title: 'Palm Meadows Courtyard Villa #18',
    project: 'Palm Meadows',
    location: 'Whitefield, Bengaluru',
    interestType: 'Buy',
    propertyType: 'Villa',
    configuration: '4 BHK',
    price: 32500000,
    area: '3,100 sq.ft',
    possession: 'Ready to Move',
    amenities: ['Gated Community', 'Private Garden', 'Near International School'],
  },
  {
    id: 'PR-204',
    title: 'One BKC Corporate Suite 902',
    project: 'One BKC',
    location: 'BKC, Mumbai',
    interestType: 'Rent',
    propertyType: 'Commercial',
    configuration: '2,800 sq.ft',
    price: 525000,
    area: '2,800 sq.ft',
    possession: 'Immediate',
    amenities: ['Grade-A Building', 'Metro Connectivity', '100% Power Backup'],
  },
  {
    id: 'PR-205',
    title: 'Kalpataru Parkview · Tower B',
    project: 'Kalpataru Parkview',
    location: 'Wakad, Pune',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '2 BHK',
    price: 9400000,
    area: '960 sq.ft',
    possession: 'Dec 2026',
    amenities: ['Balcony View', 'Covered Parking', 'RERA Registered'],
  },
  {
    id: 'PR-206',
    title: 'Pawna Crest NA Estate Plot #12',
    project: 'Pawna Crest Estates',
    location: 'Lonavala / Pawna',
    interestType: 'Invest',
    propertyType: 'Plot',
    configuration: '4,500 sq.ft',
    price: 16200000,
    area: '4,500 sq.ft',
    possession: 'Immediate',
    amenities: ['Clear NA Title', 'Road Access', 'Water & Electricity'],
  },
  {
    id: 'PR-207',
    title: 'Worli Sea Face Duplex 3401',
    project: 'Oberoi Three Sixty West',
    location: 'Worli Sea Face, Mumbai',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '4 BHK',
    price: 81000000,
    area: '3,450 sq.ft',
    possession: 'Ready to Move',
    amenities: ['Sea View', '3 Car Parks', 'Private Lift Lobby'],
  },
];

const PORTFOLIO_PROJECTS: ProjectSummary[] = [
  { id: 'PJ-01', name: 'Bayview Residences', developer: 'Rustomjee Group', location: 'Bandra West, Mumbai', reraId: 'P51800048210', configurations: '3 & 4 BHK', startingPrice: 44000000, possession: 'Ready to Move', status: 'Ready to Move' },
  { id: 'PJ-02', name: 'Pali Crest', developer: 'Sunteck Realty', location: 'Bandra West, Mumbai', reraId: 'P51800051109', configurations: '3 BHK', startingPrice: 48000000, possession: 'Ready to Move', status: 'Ready to Move' },
  { id: 'PJ-03', name: 'Palm Meadows', developer: 'Adarsh Developers', location: 'Whitefield, Bengaluru', reraId: 'PRM/KA/RERA/1251/446', configurations: '4 BHK Villas', startingPrice: 31000000, possession: 'Ready to Move', status: 'Ready to Move' },
  { id: 'PJ-04', name: 'One BKC', developer: 'Radius Developers', location: 'BKC, Mumbai', reraId: 'P51800019204', configurations: 'Grade-A Offices', startingPrice: 450000, possession: 'Immediate', status: 'Ready to Move' },
  { id: 'PJ-05', name: 'Kalpataru Parkview', developer: 'Kalpataru Ltd.', location: 'Wakad, Pune', reraId: 'P52100049812', configurations: '2 & 3 BHK', startingPrice: 8800000, possession: 'Dec 2026', status: 'Under Construction' },
  { id: 'PJ-06', name: 'Pawna Crest Estates', developer: 'Sahyadri Landmarks', location: 'Lonavala / Pawna', reraId: 'P52100055301', configurations: 'NA Plots (3,500–6,000 sq.ft)', startingPrice: 13500000, possession: 'Immediate', status: 'New Launch' },
  { id: 'PJ-07', name: 'Oberoi Three Sixty West', developer: 'Oberoi Realty', location: 'Worli Sea Face, Mumbai', reraId: 'P51900008411', configurations: '4 & 5 BHK', startingPrice: 76000000, possession: 'Ready to Move', status: 'Ready to Move' },
];

export function matchPropertiesForLead(lead: Lead): MatchedProperty[] {
  const loc = (lead.preferredLocation || lead.city || '').toLowerCase();
  const min = Number(lead.budgetMin || 0);
  const max = Number(lead.budgetMax || 0);

  return PORTFOLIO_PROPERTIES.map((p) => {
    const reasons: string[] = [];
    let score = 40;

    if (p.propertyType === lead.propertyType) {
      score += 20;
      reasons.push(`Matches ${lead.propertyType} property type`);
    }
    if (p.interestType === lead.interestType) {
      score += 10;
      reasons.push(`Available to ${lead.interestType.toLowerCase()}`);
    }
    if (loc && (p.location.toLowerCase().includes(loc.split(',')[0].trim()) || loc.includes(p.location.split(',')[0].trim().toLowerCase()))) {
      score += 15;
      reasons.push(`Located in preferred micro-market (${p.location})`);
    }
    if (lead.configuration && p.configuration.toLowerCase() === lead.configuration.toLowerCase()) {
      score += 10;
      reasons.push(`Exact ${p.configuration} configuration match`);
    }
    if ((min || max) && (!min || p.price >= min * 0.9) && (!max || p.price <= max * 1.05)) {
      score += 10;
      reasons.push(`Fits within ${budgetText(lead)} budget (${moneyShort(p.price)})`);
    }
    const matchedAmenities = (lead.mustHaves || []).filter((m) => p.amenities.some((a) => a.toLowerCase() === m.toLowerCase()));
    if (matchedAmenities.length) {
      reasons.push(`Includes must-haves: ${matchedAmenities.join(', ')}`);
    }

    return { ...p, matchScore: Math.min(99, score), reasons };
  })
    .filter((p) => p.reasons.length >= 2)
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function projectsForLead(lead: Lead): ProjectSummary[] {
  const loc = (lead.preferredLocation || lead.city || '').toLowerCase().split(',')[0].trim();
  const matched = PORTFOLIO_PROJECTS.filter((pj) => loc && pj.location.toLowerCase().includes(loc));
  return matched.length ? matched : PORTFOLIO_PROJECTS.slice(0, 3);
}

export function leadJourney(lead: Lead): JourneyStep[] {
  const saved = readFollowUps()
    .filter((f) => f.leadId === lead.id || (phoneKey(lead.phone) && f.phone === phoneKey(lead.phone)))
    .map((f) => f.step);
  return [...saved, ...(lead.flow || [])];
}

export function formatDisplayDate(input?: string | null, defaultYear = 2026): string {
  if (!input) return '—';
  const trimmed = String(input).trim();
  if (!trimmed) return '—';
  if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/.test(trimmed)) return trimmed;
  if (/^\d{1,2}\s+[A-Za-z]{3}$/.test(trimmed)) return `${trimmed} ${defaultYear}`;
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  return trimmed;
}
