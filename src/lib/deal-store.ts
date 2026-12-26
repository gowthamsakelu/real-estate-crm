import { isoDate } from './format';
import { emitStoreChange } from './store-events';

export type DealStage = 'negotiation' | 'token_paid' | 'agreement' | 'loan_processing' | 'registered' | 'closed_won' | 'lost';

export interface DealActivity {
  id: string;
  kind: 'Call' | 'Meeting' | 'Site Visit' | 'Task' | 'Note';
  title: string;
  dateTime: string;
  by: string;
  summary: string;
}

export interface DealQuote {
  id: string;
  label: string;
  quotedPrice: number;
  discount: number;
  finalOffer: number;
  approvalStatus: 'Approved' | 'Pending Approval' | 'Countered';
}

export interface DealDocument {
  id: string;
  name: string;
  category: 'KYC' | 'Booking Form' | 'Agreement' | 'Registration Papers';
  status: 'Verified' | 'Uploaded' | 'Pending';
  meta: string;
}

export interface DealItem {
  id: string;
  title: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  source: string;
  nextFollowUp: string;
  buyerBudget: string;
  buyerRequirements: string;
  coApplicants: string[];
  projectName: string;
  tower: string;
  unitNumber: string;
  unitAvailability: 'Reserved' | 'Booked' | 'Sold' | 'Available';
  propertyTitle: string;
  location: string;
  propertyType: string;
  stage: DealStage;
  dealValue: number;
  bookingAmount: number;
  receivedAmount: number;
  commissionAmount: number;
  advisorName: string;
  expectedCloseDate: string;
  /** The day the deal was marked won or registered. Deals saved before this field existed do not have it. */
  closedOn?: string;
  paymentMode: string;
  notes: string;
  milestones: { label: string; amount: number; dueDate?: string; receiptNo?: string; status: 'Paid' | 'Pending' }[];
  activities?: DealActivity[];
  quotes?: DealQuote[];
  documents?: DealDocument[];
}

export const DEAL_STAGES: { key: DealStage; label: string; pill: string }[] = [
  { key: 'negotiation', label: 'Negotiation', pill: 'warm' },
  { key: 'token_paid', label: 'Token Paid', pill: 'ongoing' },
  { key: 'agreement', label: 'Agreement', pill: 'scheduled' },
  { key: 'loan_processing', label: 'Loan Process', pill: 'pending' },
  { key: 'registered', label: 'Registered', pill: 'active' },
  { key: 'closed_won', label: 'Closed Won', pill: 'converted' },
  { key: 'lost', label: 'Lost', pill: 'draft' },
];

export const DEAL_STAGE_MAP = Object.fromEntries(DEAL_STAGES.map((s) => [s.key, s])) as Record<DealStage, { key: DealStage; label: string; pill: string }>;

const STORAGE_KEY = 'estate_crm_deals_v2';

export const DEMO_DEALS: DealItem[] = [
  {
    id: 'DL-301',
    title: 'Worli Sea Face 4 BHK Sale',
    clientName: 'Devika Malhotra',
    clientPhone: '+91 98207 55109',
    clientEmail: 'devika.m@gmail.com',
    source: 'Walk-in',
    nextFollowUp: '27 Dec, 11:30 AM (Agreement Signing)',
    buyerBudget: '₹7.5Cr – ₹8.5Cr',
    buyerRequirements: 'High-floor sea-facing 4 BHK with 3 covered car parks and private lift lobby.',
    coApplicants: ['Raghav Malhotra (Spouse · Co-Applicant)'],
    projectName: 'Oberoi Three Sixty West',
    tower: 'Tower B',
    unitNumber: 'Flat 3401 (34th Floor)',
    unitAvailability: 'Booked',
    propertyTitle: 'Oberoi Three Sixty West · 3401',
    location: 'Worli Sea Face, Mumbai',
    propertyType: 'Apartment',
    stage: 'agreement',
    dealValue: 81000000,
    bookingAmount: 8100000,
    receivedAmount: 8100000,
    commissionAmount: 1620000,
    advisorName: 'Priya Menon',
    expectedCloseDate: '2027-01-15',
    paymentMode: 'RTGS + Home Loan',
    notes: '10% token & allotment paid. Draft Agreement for Sale shared with buyer legal counsel.',
    milestones: [
      { label: 'Token / Booking Amount (10%)', amount: 8100000, dueDate: '12 Dec 2026', receiptNo: 'RCPT-8812', status: 'Paid' },
      { label: 'Agreement Execution (20%)', amount: 16200000, dueDate: '30 Dec 2026', status: 'Pending' },
      { label: 'Loan Disbursement & Registration (70%)', amount: 56700000, dueDate: '15 Jan 2027', status: 'Pending' },
    ],
    activities: [
      { id: 'act-1', kind: 'Meeting', title: 'Legal Agreement Review', dateTime: '22 Dec, 04:00 PM', by: 'Priya Menon', summary: 'Reviewed stamp duty & car park clauses with buyer counsel.' },
      { id: 'act-2', kind: 'Call', title: 'Booking Confirmation Call', dateTime: '12 Dec, 06:15 PM', by: 'Priya Menon', summary: 'Confirmed RTGS receipt for 10% booking amount.' },
      { id: 'act-3', kind: 'Site Visit', title: '34th Floor Unit Inspection', dateTime: '09 Dec, 11:00 AM', by: 'Priya Menon', summary: 'Verified sunset sea view and private lift lobby.' },
    ],
    quotes: [
      { id: 'q-1', label: 'Final Approved Offer (V2)', quotedPrice: 83500000, discount: 2500000, finalOffer: 81000000, approvalStatus: 'Approved' },
      { id: 'q-2', label: 'Initial Developer Quote (V1)', quotedPrice: 83500000, discount: 0, finalOffer: 83500000, approvalStatus: 'Countered' },
    ],
    documents: [
      { id: 'd-1', name: 'PAN, Aadhaar & Address Proof (2 Applicants)', category: 'KYC', status: 'Verified', meta: 'PDF · Verified' },
      { id: 'd-2', name: 'Signed Booking Application Form', category: 'Booking Form', status: 'Verified', meta: 'Signed 12 Dec' },
      { id: 'd-3', name: 'Draft Agreement for Sale', category: 'Agreement', status: 'Uploaded', meta: 'Under Legal Review' },
      { id: 'd-4', name: 'Stamp Duty & Index II Registration', category: 'Registration Papers', status: 'Pending', meta: 'Scheduled Jan 2027' },
    ],
  },
  {
    id: 'DL-302',
    title: 'Bandra West 3 BHK Acquisition',
    clientName: 'Siddharth Kapoor',
    clientPhone: '+91 98201 44512',
    clientEmail: 'siddharth.kapoor@gmail.com',
    source: '99acres',
    nextFollowUp: '28 Dec, 11:00 AM (Car Park Approval)',
    buyerBudget: '₹4.2Cr – ₹5.0Cr',
    buyerRequirements: 'Sea-facing or quiet lane 3 BHK with 2 covered car parks & modern clubhouse.',
    coApplicants: ['Nandini Kapoor (Spouse)'],
    projectName: 'Bayview Residences',
    tower: 'Tower A',
    unitNumber: 'Flat 1402 (14th Floor)',
    unitAvailability: 'Reserved',
    propertyTitle: 'Bayview Residences · 14th Floor',
    location: 'Bandra West, Mumbai',
    propertyType: 'Apartment',
    stage: 'token_paid',
    dealValue: 46500000,
    bookingAmount: 1000000,
    receivedAmount: 1000000,
    commissionAmount: 930000,
    advisorName: 'Aarav Kulkarni',
    expectedCloseDate: '2027-01-28',
    paymentMode: 'Self-Funded + HDFC Loan',
    notes: 'Token cheque cleared. Negotiating 2nd covered car park inclusion in final allotment letter.',
    milestones: [
      { label: 'Initial Token Cheque', amount: 1000000, dueDate: '21 Dec 2026', receiptNo: 'RCPT-8841', status: 'Paid' },
      { label: '10% Earnest Money', amount: 3650000, dueDate: '05 Jan 2027', status: 'Pending' },
      { label: 'Final Possession Payment', amount: 41850000, dueDate: '28 Jan 2027', status: 'Pending' },
    ],
    activities: [
      { id: 'act-21', kind: 'Call', title: 'Negotiation Follow-up', dateTime: '23 Dec, 03:30 PM', by: 'Aarav Kulkarni', summary: 'Requested developer approval for 2nd podium parking.' },
      { id: 'act-22', kind: 'Task', title: 'Prepare Allotment Letter', dateTime: '27 Dec, 10:00 AM', by: 'Aarav Kulkarni', summary: 'Collect co-applicant PAN before issuing allotment.' },
    ],
    quotes: [
      { id: 'q-21', label: 'Negotiated Offer (with 2nd Car Park)', quotedPrice: 48000000, discount: 1500000, finalOffer: 46500000, approvalStatus: 'Pending Approval' },
    ],
    documents: [
      { id: 'd-21', name: 'Siddharth & Nandini KYC', category: 'KYC', status: 'Verified', meta: 'PAN + Aadhaar' },
      { id: 'd-22', name: 'Token Booking Form', category: 'Booking Form', status: 'Uploaded', meta: 'Signed 21 Dec' },
      { id: 'd-23', name: 'Agreement for Sale', category: 'Agreement', status: 'Pending', meta: 'After 10% Earnest' },
      { id: 'd-24', name: 'Registration Papers', category: 'Registration Papers', status: 'Pending', meta: 'Awaiting Agreement' },
    ],
  },
  {
    id: 'DL-303',
    title: 'BKC Grade-A Office Lease',
    clientName: 'Rajeshwari Enterprises',
    clientPhone: '+91 98331 66090',
    clientEmail: 'ops@rajeshwarient.in',
    source: 'Referral',
    nextFollowUp: '29 Dec, 02:30 PM (LOI Sign-off)',
    buyerBudget: '₹4.5L – ₹6.0L / mo',
    buyerRequirements: 'Grade-A furnished office for 35-seat finance advisory team near metro.',
    coApplicants: ['Rajeshwari Capital Pvt Ltd (Corporate Entity)'],
    projectName: 'One BKC',
    tower: 'Tower A',
    unitNumber: 'Suite 902 (9th Floor)',
    unitAvailability: 'Reserved',
    propertyTitle: 'One BKC Corporate Suite 902',
    location: 'BKC, Mumbai',
    propertyType: 'Commercial',
    stage: 'negotiation',
    dealValue: 6300000,
    bookingAmount: 525000,
    receivedAmount: 0,
    commissionAmount: 525000,
    advisorName: 'Priya Menon',
    expectedCloseDate: '2027-01-10',
    paymentMode: 'Corporate NEFT (6-Month Deposit)',
    notes: '36-month lock-in agreed; reviewing fit-out rent-free period (45 days vs 30 days).',
    milestones: [
      { label: 'Security Deposit (6 Months)', amount: 3150000, dueDate: '05 Jan 2027', status: 'Pending' },
      { label: 'First Month Advance Rent', amount: 525000, dueDate: '10 Jan 2027', status: 'Pending' },
    ],
  },
  {
    id: 'DL-304',
    title: 'Whitefield Villa Purchase',
    clientName: 'Ananya Sharma',
    clientPhone: '+91 98118 77320',
    clientEmail: 'ananya.s@outlook.com',
    source: 'MagicBricks',
    nextFollowUp: '26 Dec, 05:00 PM (Bank Sanction)',
    buyerBudget: '₹2.8Cr – ₹3.5Cr',
    buyerRequirements: 'Gated villa community near international schools with private garden.',
    coApplicants: ['Aditya Sharma (Co-Applicant)'],
    projectName: 'Palm Meadows',
    tower: 'Phase II',
    unitNumber: 'Villa #18',
    unitAvailability: 'Booked',
    propertyTitle: 'Palm Meadows Courtyard Villa #18',
    location: 'Whitefield, Bengaluru',
    propertyType: 'Villa',
    stage: 'loan_processing',
    dealValue: 32500000,
    bookingAmount: 500000,
    receivedAmount: 6500000,
    commissionAmount: 650000,
    advisorName: 'Vikramjit Nair',
    expectedCloseDate: '2027-01-22',
    paymentMode: 'ICICI Home Loan',
    notes: 'Legal title verification & valuation completed by ICICI. Sanction letter expected this week.',
    milestones: [
      { label: 'Down Payment (20%)', amount: 6500000, dueDate: '15 Dec 2026', receiptNo: 'RCPT-8790', status: 'Paid' },
      { label: 'Bank Disbursement (80%)', amount: 26000000, dueDate: '22 Jan 2027', status: 'Pending' },
    ],
  },
  {
    id: 'DL-305',
    title: 'Wakad 2 BHK Resale Closure',
    clientName: 'Rohan & Sneha Kulkarni',
    clientPhone: '+91 98220 44190',
    clientEmail: 'rohan.k@gmail.com',
    source: 'Website',
    nextFollowUp: 'Completed',
    buyerBudget: '₹85L – ₹1.0Cr',
    buyerRequirements: '2 BHK near Hinjewadi IT Park, ready possession.',
    coApplicants: ['Sneha Kulkarni (Joint Owner)'],
    projectName: 'Kalpataru Parkview',
    tower: 'Tower B',
    unitNumber: 'Flat 804 (8th Floor)',
    unitAvailability: 'Sold',
    propertyTitle: 'Kalpataru Parkview · Tower B',
    location: 'Wakad, Pune',
    propertyType: 'Apartment',
    stage: 'closed_won',
    dealValue: 9400000,
    bookingAmount: 200000,
    receivedAmount: 9400000,
    commissionAmount: 188000,
    advisorName: 'Neha Deshmukh',
    expectedCloseDate: '2026-12-18',
    paymentMode: 'SBI Home Loan',
    notes: 'Sale deed registered and keys handed over to client.',
    milestones: [
      { label: 'Token + Down Payment', amount: 1900000, dueDate: '01 Dec 2026', receiptNo: 'RCPT-8701', status: 'Paid' },
      { label: 'SBI Loan Disbursement', amount: 7500000, dueDate: '18 Dec 2026', receiptNo: 'RCPT-8830', status: 'Paid' },
    ],
  },
];

export function readDeals(): DealItem[] {
  if (typeof window === 'undefined') return DEMO_DEALS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_DEALS);
}

export function writeDeals(list: DealItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export const isWonStage = (stage: DealStage) => stage === 'closed_won' || stage === 'registered';

/** Records the day a deal is won, and clears it when the deal is reopened. */
function withCloseDay(next: DealItem, before?: DealItem): DealItem {
  if (!isWonStage(next.stage)) return { ...next, closedOn: undefined };
  if (before && isWonStage(before.stage)) return next;
  return { ...next, closedOn: isoDate(new Date()) };
}

export function saveDeal(
  payload: Omit<DealItem, 'id' | 'milestones' | 'activities' | 'quotes' | 'documents'>,
  opts?: { mode?: 'add' | 'edit'; id?: string }
): DealItem {
  const list = readDeals();
  if (opts?.mode === 'edit' && opts.id) {
    const idx = list.findIndex((x) => x.id === opts.id);
    if (idx === -1) throw new Error('Deal not found.');
    const updated = withCloseDay({ ...list[idx], ...payload }, list[idx]);
    list[idx] = updated;
    writeDeals(list);
    return updated;
  }
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 300);
  const nextNum = Math.max(305, ...nums) + 1;
  const pending = Math.max(0, payload.dealValue - payload.receivedAmount);
  const created = withCloseDay({
    ...payload,
    id: `DL-${nextNum}`,
    milestones: [
      ...(payload.receivedAmount > 0 ? [{ label: 'Booking / Initial Payment', amount: payload.receivedAmount, status: 'Paid' as const }] : []),
      ...(pending > 0 ? [{ label: 'Balance Due', amount: pending, status: 'Pending' as const }] : []),
    ],
  });
  writeDeals([created, ...list]);
  return created;
}

export function patchDeal(id: string, patch: Partial<DealItem>): DealItem | null {
  const list = readDeals();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  list[idx] = withCloseDay({ ...list[idx], ...patch }, list[idx]);
  writeDeals(list);
  return list[idx];
}

export function removeDeal(id: string) {
  writeDeals(readDeals().filter((x) => x.id !== id));
}
