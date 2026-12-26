import type { JourneyStep } from './lead-store';
import type { InterestTemp } from './site-visit-store';
import { emitStoreChange } from './store-events';

export type FollowUpBucket = 'overdue' | 'today' | 'upcoming' | 'completed';
export type FollowUpType = 'Call' | 'WhatsApp' | 'Email' | 'Meeting';
export type FollowUpPriority = 'High' | 'Medium' | 'Low';
export type FollowUpOutcome = 'Connected' | 'No Answer' | 'Call Back' | 'Interested' | 'Not Interested';

export interface FollowUpItem {
  id: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  type: FollowUpType;
  dueDate: string; // YYYY-MM-DD
  dueTime: string;
  bucket: FollowUpBucket;
  priority: FollowUpPriority;
  assignedAgent: string;
  project: string;
  interestedProperty: string;
  budget: string;
  leadStage: 'New' | 'Contacted' | 'Warm' | 'Hot' | 'Converted' | 'Lost';
  interestTag: InterestTemp;
  lastSiteVisit: string;
  outcome?: FollowUpOutcome;
  completionNotes?: string;
  conversations: JourneyStep[];
}

const STORAGE_KEY = 'estate_crm_followups_page_v1';

export const DEMO_FOLLOWUPS: FollowUpItem[] = [
  {
    id: 'FU-501',
    buyerName: 'Siddharth Kapoor',
    buyerPhone: '+91 98201 44512',
    buyerEmail: 'siddharth.kapoor@gmail.com',
    type: 'Call',
    dueDate: '2026-12-24',
    dueTime: '11:00 AM',
    bucket: 'overdue',
    priority: 'High',
    assignedAgent: 'Aarav Kulkarni',
    project: 'Bayview Residences',
    interestedProperty: 'Bayview Residences · Flat 1402 (3 BHK)',
    budget: '₹4.2Cr – ₹5.0Cr',
    leadStage: 'Hot',
    interestTag: 'Hot',
    lastSiteVisit: '22 Dec · Liked sea view & layout',
    conversations: [
      { date: '23 Dec', time: '04:15 PM', type: 'call', iconBg: 'icon-green', title: 'Called: Connected', desc: 'Requested 2nd covered podium parking approval before token.', author: 'By Aarav Kulkarni' },
      { date: '21 Dec', time: '10:35 AM', type: 'whatsapp', iconBg: 'icon-green', title: 'Brochure Shared', desc: 'Sent 3 BHK floor plan and price sheet.', author: 'By Aarav Kulkarni' },
    ],
  },
  {
    id: 'FU-502',
    buyerName: 'Rajeshwari Enterprises',
    buyerPhone: '+91 98331 66090',
    buyerEmail: 'ops@rajeshwarient.in',
    type: 'Email',
    dueDate: '2026-12-24',
    dueTime: '04:30 PM',
    bucket: 'overdue',
    priority: 'High',
    assignedAgent: 'Priya Menon',
    project: 'One BKC',
    interestedProperty: 'One BKC Corporate Suite 902',
    budget: '₹4.5L – ₹6.0L / mo',
    leadStage: 'Warm',
    interestTag: 'Warm',
    lastSiteVisit: '20 Dec · Inspected 9th floor wing',
    conversations: [
      { date: '20 Dec', time: '02:00 PM', type: 'email', iconBg: 'icon-blue', title: 'Lease Proposal Sent', desc: 'Shared 36-month lock-in terms and CAM breakup.', author: 'By Priya Menon' },
    ],
  },
  {
    id: 'FU-503',
    buyerName: 'Ananya Sharma',
    buyerPhone: '+91 98118 77320',
    buyerEmail: 'ananya.s@outlook.com',
    type: 'WhatsApp',
    dueDate: '2026-12-25',
    dueTime: '02:00 PM',
    bucket: 'today',
    priority: 'High',
    assignedAgent: 'Vikramjit Nair',
    project: 'Palm Meadows',
    interestedProperty: 'Palm Meadows · Villa #18 (4 BHK)',
    budget: '₹2.8Cr – ₹3.5Cr',
    leadStage: 'Hot',
    interestTag: 'Hot',
    lastSiteVisit: '23 Dec · Shortlisted Villa #18',
    conversations: [
      { date: '23 Dec', time: '05:00 PM', type: 'followup', iconBg: 'icon-blue', title: 'Post-Visit Follow-up', desc: 'Send detailed cost sheet and annual maintenance schedule.', author: 'By Vikramjit Nair' },
    ],
  },
  {
    id: 'FU-504',
    buyerName: 'Karanveer Singh',
    buyerPhone: '+91 97650 19822',
    buyerEmail: 'karanveer.singh@gmail.com',
    type: 'Call',
    dueDate: '2026-12-25',
    dueTime: '05:30 PM',
    bucket: 'today',
    priority: 'Medium',
    assignedAgent: 'Neha Deshmukh',
    project: 'Kalpataru Parkview',
    interestedProperty: 'Kalpataru Parkview · Tower B (2 BHK)',
    budget: '₹85L – ₹1.05Cr',
    leadStage: 'New',
    interestTag: 'Warm',
    lastSiteVisit: 'Not visited yet',
    conversations: [
      { date: '24 Dec', time: '05:20 PM', type: 'note', iconBg: 'icon-blue', title: 'Lead Assigned', desc: 'Interested in 2 BHK near Hinjewadi IT Park.', author: 'By Estate Admin' },
    ],
  },
  {
    id: 'FU-505',
    buyerName: 'Dr. Meera & Vivek Rao',
    buyerPhone: '+91 98452 30911',
    buyerEmail: 'meera.rao@clinic.in',
    type: 'Meeting',
    dueDate: '2026-12-28',
    dueTime: '11:30 AM',
    bucket: 'upcoming',
    priority: 'Medium',
    assignedAgent: 'Neha Deshmukh',
    project: 'Pawna Crest Estates',
    interestedProperty: 'Pawna Crest NA Plot #12',
    budget: '₹1.4Cr – ₹1.8Cr',
    leadStage: 'Warm',
    interestTag: 'Warm',
    lastSiteVisit: 'Rescheduling for Sunday',
    conversations: [
      { date: '24 Dec', time: '08:30 AM', type: 'call', iconBg: 'icon-green', title: 'Call: Rescheduled', desc: 'Requested Sunday morning slot after clinic hours.', author: 'By Neha Deshmukh' },
    ],
  },
  {
    id: 'FU-506',
    buyerName: 'Devika Malhotra',
    buyerPhone: '+91 98207 55109',
    buyerEmail: 'devika.m@gmail.com',
    type: 'Call',
    dueDate: '2026-12-22',
    dueTime: '06:00 PM',
    bucket: 'completed',
    priority: 'Low',
    assignedAgent: 'Priya Menon',
    project: 'Oberoi Three Sixty West',
    interestedProperty: 'Oberoi Three Sixty West · 3401',
    budget: '₹7.5Cr – ₹8.5Cr',
    leadStage: 'Converted',
    interestTag: 'Hot',
    lastSiteVisit: '09 Dec · Finalized 34th floor unit',
    outcome: 'Interested',
    completionNotes: 'Token cheque received; moved to Agreement stage.',
    conversations: [
      { date: '22 Dec', time: '06:00 PM', type: 'note', iconBg: 'icon-blue', title: 'Completed: Interested', desc: 'Token cheque received; moved to Agreement stage.', author: 'By Priya Menon' },
    ],
  },
];

export function readFollowUpItems(): FollowUpItem[] {
  if (typeof window === 'undefined') return DEMO_FOLLOWUPS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_FOLLOWUPS);
}

export function writeFollowUpItems(list: FollowUpItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export function patchFollowUpItem(id: string, patch: Partial<FollowUpItem>): FollowUpItem | null {
  const list = readFollowUpItems();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  writeFollowUpItems(list);
  return list[idx];
}

export function addFollowUpItem(
  payload: Omit<FollowUpItem, 'id' | 'conversations'> & { initialNote?: string }
): FollowUpItem {
  const list = readFollowUpItems();
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 500);
  const nextNum = Math.max(506, ...nums) + 1;
  const created: FollowUpItem = {
    ...payload,
    id: `FU-${nextNum}`,
    conversations: payload.initialNote
      ? [
          {
            date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
            time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            type: 'followup',
            iconBg: 'icon-blue',
            title: `Scheduled ${payload.type}`,
            desc: payload.initialNote,
            author: `By ${payload.assignedAgent}`,
          },
        ]
      : [],
  };
  writeFollowUpItems([created, ...list]);
  return created;
}
