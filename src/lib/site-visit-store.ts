import { emitStoreChange } from './store-events';

export type VisitStatus = 'Scheduled' | 'Confirmed' | 'Completed' | 'Cancelled' | 'No-show';
export type InterestTemp = 'Hot' | 'Warm' | 'Cold';

export interface ShownProperty {
  id: string;
  name: string;
  unit: string;
  reaction: 'Liked' | 'Maybe' | 'Rejected';
}

export interface VisitHistoryItem {
  id: string;
  dateTime: string;
  title: string;
  desc: string;
  by: string;
}

export interface SiteVisitItem {
  id: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  projectOrUnit: string;
  location: string;
  visitDate: string;
  visitTime: string;
  status: VisitStatus;
  assignedAgent: string;
  channelPartner: string;
  leadSource: string;
  visitorsCount: number;
  pickupNeeded: boolean;
  pickupAddress: string;
  pickupTime: string;
  driverName: string;
  vehicleInfo: string;
  travelCost: number;
  budget: string;
  bhk: string;
  preferredLocation: string;
  purpose: 'Own Use' | 'Investment';
  purchaseTimeline: string;
  propertiesShown: ShownProperty[];
  interestTag?: InterestTemp;
  rating?: number;
  likedPoints?: string;
  objections?: string;
  agentRemarks?: string;
  nextAction: string;
  nextFollowUpDate: string;
  followUpOwner: string;
  docs: { label: string; status: 'Uploaded' | 'Shared' | 'Signed' | 'Pending'; meta: string }[];
  history: VisitHistoryItem[];
}

export const VISIT_STATUS_PILL: Record<VisitStatus, string> = {
  Scheduled: 'scheduled',
  Confirmed: 'active',
  Completed: 'converted',
  Cancelled: 'draft',
  'No-show': 'hot',
};

export const INTEREST_PILL: Record<InterestTemp, string> = {
  Hot: 'hot',
  Warm: 'warm',
  Cold: 'new',
};

const STORAGE_KEY = 'estate_crm_site_visits_v1';

export const DEMO_VISITS: SiteVisitItem[] = [
  {
    id: 'SV-401',
    buyerName: 'Siddharth Kapoor',
    buyerPhone: '+91 98201 44512',
    buyerEmail: 'siddharth.kapoor@gmail.com',
    projectOrUnit: 'Bayview Residences · Flat 1402 (3 BHK)',
    location: 'Bandra West, Mumbai',
    visitDate: '2026-12-28',
    visitTime: '11:00 AM',
    status: 'Confirmed',
    assignedAgent: 'Aarav Kulkarni',
    channelPartner: 'Direct',
    leadSource: '99acres',
    visitorsCount: 3,
    pickupNeeded: true,
    pickupAddress: '24, Juhu Tara Road, Santacruz West, Mumbai',
    pickupTime: '10:15 AM',
    driverName: 'Ramesh Pawar',
    vehicleInfo: 'Toyota Innova Crysta · MH 01 DN 4421',
    travelCost: 850,
    budget: '₹4.2Cr – ₹5.0Cr',
    bhk: '3 BHK',
    preferredLocation: 'Bandra West, Mumbai',
    purpose: 'Own Use',
    purchaseTimeline: 'Within 1 month',
    propertiesShown: [
      { id: 'ps-1', name: 'Bayview Residences', unit: 'Flat 1402 · 14th Floor', reaction: 'Liked' },
      { id: 'ps-2', name: 'Pali Crest Sky Suites', unit: 'Flat 1901 · 19th Floor', reaction: 'Maybe' },
    ],
    interestTag: 'Hot',
    rating: 5,
    likedPoints: 'Sea-facing living deck, quiet lane off Pali Hill, ready possession.',
    objections: 'Needs confirmation on 2nd covered podium parking slot.',
    agentRemarks: 'Buyer is ready with funds; developer approval for 2nd car park will close the deal.',
    nextAction: 'Share parking allotment letter & schedule token meeting',
    nextFollowUpDate: '29 Dec, 11:00 AM',
    followUpOwner: 'Aarav Kulkarni',
    docs: [
      { label: 'Site Visit Photo (Bayview Lobby)', status: 'Uploaded', meta: 'IMG_4412.jpg' },
      { label: 'Signed Site Visit Form', status: 'Signed', meta: 'Signed by Siddharth Kapoor' },
      { label: 'Bayview Residences Brochure', status: 'Shared', meta: 'Sent on WhatsApp' },
    ],
    history: [
      { id: 'h-1', dateTime: '24 Dec, 05:10 PM', title: 'Visit Confirmed', desc: 'Buyer confirmed 11:00 AM slot and pickup from Juhu Tara Road.', by: 'Aarav Kulkarni' },
      { id: 'h-2', dateTime: '22 Dec, 04:20 PM', title: 'Visit Scheduled', desc: 'Created site visit request after initial discovery call.', by: 'Aarav Kulkarni' },
    ],
  },
  {
    id: 'SV-402',
    buyerName: 'Ananya Sharma',
    buyerPhone: '+91 98118 77320',
    buyerEmail: 'ananya.s@outlook.com',
    projectOrUnit: 'Palm Meadows · Villa #18 (4 BHK)',
    location: 'Whitefield, Bengaluru',
    visitDate: '2026-12-26',
    visitTime: '03:30 PM',
    status: 'Completed',
    assignedAgent: 'Vikramjit Nair',
    channelPartner: 'Apex Realty Partners',
    leadSource: 'MagicBricks',
    visitorsCount: 2,
    pickupNeeded: true,
    pickupAddress: 'ITC Gardenia, Residency Road, Bengaluru',
    pickupTime: '02:30 PM',
    driverName: 'Suresh Gowda',
    vehicleInfo: 'Honda City · KA 03 MG 1920',
    travelCost: 650,
    budget: '₹2.8Cr – ₹3.5Cr',
    bhk: '4 BHK Villa',
    preferredLocation: 'Whitefield, Bengaluru',
    purpose: 'Own Use',
    purchaseTimeline: '1 - 3 months',
    propertiesShown: [
      { id: 'ps-3', name: 'Palm Meadows', unit: 'Villa #18', reaction: 'Liked' },
      { id: 'ps-4', name: 'Prestige Glenwood', unit: 'Villa #09', reaction: 'Rejected' },
    ],
    interestTag: 'Warm',
    rating: 4,
    likedPoints: 'Private garden space, gated security, clubhouse facilities.',
    objections: 'Wants clarity on annual maintenance charges and club membership.',
    agentRemarks: 'Strong fit for Villa #18; following up with cost sheet.',
    nextAction: 'Send detailed cost sheet & maintenance breakup',
    nextFollowUpDate: '27 Dec, 04:00 PM',
    followUpOwner: 'Vikramjit Nair',
    docs: [
      { label: 'Villa #18 Walkthrough Photo', status: 'Uploaded', meta: 'IMG_8821.jpg' },
      { label: 'Signed Site Visit Form', status: 'Signed', meta: 'Signed by Ananya Sharma' },
      { label: 'Palm Meadows Master Plan Brochure', status: 'Shared', meta: 'Shared via Email' },
    ],
    history: [
      { id: 'h-21', dateTime: '26 Dec, 05:00 PM', title: 'Marked Completed', desc: 'Walkthrough completed; feedback recorded as Warm (4/5).', by: 'Vikramjit Nair' },
      { id: 'h-22', dateTime: '23 Dec, 11:00 AM', title: 'Visit Confirmed', desc: 'Cab pickup arranged from ITC Gardenia.', by: 'Vikramjit Nair' },
    ],
  },
  {
    id: 'SV-403',
    buyerName: 'Karanveer Singh',
    buyerPhone: '+91 97650 19822',
    buyerEmail: 'karanveer.singh@gmail.com',
    projectOrUnit: 'Kalpataru Parkview · Tower B (2 BHK)',
    location: 'Wakad, Pune',
    visitDate: '2026-12-29',
    visitTime: '10:30 AM',
    status: 'Scheduled',
    assignedAgent: 'Neha Deshmukh',
    channelPartner: 'Direct',
    leadSource: 'Meta Ads',
    visitorsCount: 2,
    pickupNeeded: false,
    pickupAddress: 'Self-Drive (Direct at Site)',
    pickupTime: '—',
    driverName: '—',
    vehicleInfo: 'Self-Drive',
    travelCost: 0,
    budget: '₹85L – ₹1.05Cr',
    bhk: '2 BHK',
    preferredLocation: 'Wakad, Pune',
    purpose: 'Own Use',
    purchaseTimeline: '3 - 6 months',
    propertiesShown: [{ id: 'ps-5', name: 'Kalpataru Parkview', unit: 'Tower B · Sample Flat', reaction: 'Maybe' }],
    nextAction: 'Confirm visit attendance 2 hours prior',
    nextFollowUpDate: '29 Dec, 08:30 AM',
    followUpOwner: 'Neha Deshmukh',
    docs: [
      { label: 'Site Visit Photo', status: 'Pending', meta: 'After Visit' },
      { label: 'Signed Visit Form', status: 'Pending', meta: 'At Site Desk' },
      { label: 'Kalpataru Parkview Brochure', status: 'Shared', meta: 'Sent on WhatsApp' },
    ],
    history: [
      { id: 'h-31', dateTime: '25 Dec, 12:15 PM', title: 'Visit Scheduled', desc: 'Scheduled sample flat tour for 29 Dec, 10:30 AM.', by: 'Neha Deshmukh' },
    ],
  },
  {
    id: 'SV-404',
    buyerName: 'Dr. Meera & Vivek Rao',
    buyerPhone: '+91 98452 30911',
    buyerEmail: 'meera.rao@clinic.in',
    projectOrUnit: 'Pawna Crest Estates · Plot #12',
    location: 'Lonavala / Pawna',
    visitDate: '2026-12-24',
    visitTime: '12:00 PM',
    status: 'Cancelled',
    assignedAgent: 'Neha Deshmukh',
    channelPartner: 'Direct',
    leadSource: 'Website',
    visitorsCount: 2,
    pickupNeeded: true,
    pickupAddress: 'Worli Sea Face, Mumbai',
    pickupTime: '09:30 AM',
    driverName: 'Manoj Shinde',
    vehicleInfo: 'Maruti Ertiga · MH 12 PQ 8810',
    travelCost: 0,
    budget: '₹1.4Cr – ₹1.8Cr',
    bhk: '4,500 sq.ft NA Plot',
    preferredLocation: 'Lonavala / Pawna',
    purpose: 'Investment',
    purchaseTimeline: '1 - 3 months',
    propertiesShown: [],
    interestTag: 'Cold',
    rating: 2,
    likedPoints: 'Interested in lakefront location.',
    objections: 'Cancelled due to clinic schedule; requested weekend reschedule.',
    agentRemarks: 'Re-engage for next Sunday morning slot.',
    nextAction: 'Propose next Sunday 10 AM slot',
    nextFollowUpDate: '30 Dec, 06:00 PM',
    followUpOwner: 'Neha Deshmukh',
    docs: [
      { label: 'Pawna Crest Layout Brochure', status: 'Shared', meta: 'Sent on WhatsApp' },
    ],
    history: [
      { id: 'h-41', dateTime: '24 Dec, 08:30 AM', title: 'Visit Cancelled', desc: 'Buyer cancelled due to emergency OT duty.', by: 'Neha Deshmukh' },
    ],
  },
];

export function readVisits(): SiteVisitItem[] {
  if (typeof window === 'undefined') return DEMO_VISITS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_VISITS);
}

export function writeVisits(list: SiteVisitItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export function saveVisit(
  payload: Partial<SiteVisitItem> & { buyerName: string; projectOrUnit: string },
  opts?: { mode?: 'add' | 'edit'; id?: string }
): SiteVisitItem {
  const list = readVisits();
  if (opts?.mode === 'edit' && opts.id) {
    const idx = list.findIndex((x) => x.id === opts.id);
    if (idx === -1) throw new Error('Site visit not found.');
    const updated: SiteVisitItem = { ...list[idx], ...payload };
    list[idx] = updated;
    writeVisits(list);
    return updated;
  }
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 400);
  const nextNum = Math.max(404, ...nums) + 1;
  const created: SiteVisitItem = {
    id: `SV-${nextNum}`,
    buyerPhone: '',
    buyerEmail: '',
    location: '',
    visitDate: new Date().toISOString().slice(0, 10),
    visitTime: '11:00 AM',
    status: 'Scheduled',
    assignedAgent: 'Aarav Kulkarni',
    channelPartner: 'Direct',
    leadSource: 'Website',
    visitorsCount: 2,
    pickupNeeded: false,
    pickupAddress: 'Direct at Site',
    pickupTime: '—',
    driverName: '—',
    vehicleInfo: 'Self-Drive',
    travelCost: 0,
    budget: '—',
    bhk: '3 BHK',
    preferredLocation: '',
    purpose: 'Own Use',
    purchaseTimeline: '1 - 3 months',
    propertiesShown: [],
    nextAction: 'Confirm visit 2 hours before slot',
    nextFollowUpDate: 'Tomorrow',
    followUpOwner: 'Aarav Kulkarni',
    docs: [{ label: 'Site Visit Form', status: 'Pending', meta: 'At Site' }],
    history: [
      {
        id: `h-${Date.now()}`,
        dateTime: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        title: 'Visit Scheduled',
        desc: `Scheduled site visit for ${payload.projectOrUnit}.`,
        by: 'Estate Admin',
      },
    ],
    ...payload,
  };
  writeVisits([created, ...list]);
  return created;
}

export function patchVisit(id: string, patch: Partial<SiteVisitItem>, historyEntry?: Omit<VisitHistoryItem, 'id'>): SiteVisitItem | null {
  const list = readVisits();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  const cur = list[idx];
  const nextHistory = historyEntry
    ? [{ id: `h-${Date.now()}`, ...historyEntry }, ...(cur.history || [])]
    : cur.history;
  list[idx] = { ...cur, ...patch, history: nextHistory };
  writeVisits(list);
  return list[idx];
}

export function removeVisit(id: string) {
  writeVisits(readVisits().filter((x) => x.id !== id));
}
