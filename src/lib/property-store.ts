import { emitStoreChange } from './store-events';

export type PropertyStatus = 'active' | 'draft';

export interface PropertyVisit {
  id: string;
  leadName: string;
  advisor: string;
  dateTime: string;
  status: 'Scheduled' | 'Completed';
  feedback: string;
}

export interface PropertyDocument {
  id: string;
  name: string;
  category: 'Brochure' | 'RERA Certificate' | 'Title Papers' | 'Approvals';
  status: 'Verified' | 'Uploaded' | 'Pending';
  meta: string;
}

export interface PropertyMedia {
  id: string;
  label: string;
  kind: 'Photo' | 'Floor Plan' | 'Video Tour';
  meta: string;
}

export interface PropertyItem {
  id: string;
  name: string;
  project: string;
  location: string;
  city: string;
  status: PropertyStatus;
  featured: boolean;
  assignedAgent: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  ownerStatus?: 'Verified' | 'Active' | 'Pending KYC';
  interestType: 'Buy' | 'Rent' | 'Invest';
  propertyType: 'Apartment' | 'Villa' | 'Plot' | 'Commercial' | 'Penthouse';
  configuration: string;
  areaSqFt: number;
  price: number;
  pricePerSqFt: number;
  tokenAmount: number;
  facing: string;
  floor: string;
  possession: string;
  reraId: string;
  siteVisits: number;
  inquiriesCount: number;
  description: string;
  amenities: string[];
  visits?: PropertyVisit[];
  documents?: PropertyDocument[];
  media?: PropertyMedia[];
}

const STORAGE_KEY = 'estate_crm_properties_v1';

export const DEMO_PROPERTIES: PropertyItem[] = [
  {
    id: 'PR-201',
    name: 'Bayview Residences · 14th Floor',
    project: 'Bayview Residences',
    location: 'Bandra West, Mumbai',
    city: 'Mumbai',
    status: 'active',
    featured: true,
    assignedAgent: 'Aarav Kulkarni',
    ownerName: 'Rajeshwari Khanna',
    ownerPhone: '+91 98200 71234',
    ownerEmail: 'rajeshwari.khanna@gmail.com',
    ownerStatus: 'Verified',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '3 BHK',
    areaSqFt: 1680,
    price: 46500000,
    pricePerSqFt: 27678,
    tokenAmount: 1000000,
    facing: 'West (Sea Facing)',
    floor: '14th of 28 Floors',
    possession: 'Ready to Move',
    reraId: 'P51800048210',
    siteVisits: 14,
    inquiriesCount: 9,
    description:
      'Spacious 3 BHK sea-facing residence on a quiet tree-lined lane off Pali Hill. Features floor-to-ceiling glazing, Italian marble flooring, and 2 covered podium car parks.',
    amenities: ['2 Covered Parking', 'Vastu Compliant', 'Clubhouse & Gym', 'Ready to Move', 'Sea View', '24x7 Security'],
    visits: [
      { id: 'sv-1', leadName: 'Siddharth Kapoor', advisor: 'Aarav Kulkarni', dateTime: '28 Dec, 11:00 AM', status: 'Scheduled', feedback: 'Confirming 2nd covered car park & sea-view balcony.' },
      { id: 'sv-2', leadName: 'Anjali Deshpande', advisor: 'Aarav Kulkarni', dateTime: '20 Dec, 04:30 PM', status: 'Completed', feedback: 'Liked natural light and layout; discussing budget with family.' },
    ],
    documents: [
      { id: 'doc-1', name: 'Bayview Residences E-Brochure', category: 'Brochure', status: 'Uploaded', meta: 'PDF · 4.2 MB' },
      { id: 'doc-2', name: 'MahaRERA Registration Certificate', category: 'RERA Certificate', status: 'Verified', meta: 'P51800048210' },
      { id: 'doc-3', name: 'Chain of Title & Search Report', category: 'Title Papers', status: 'Verified', meta: '30-Year Clear Title' },
      { id: 'doc-4', name: 'OC & Municipal Commencement Approval', category: 'Approvals', status: 'Verified', meta: 'BMC Approved' },
    ],
    media: [
      { id: 'med-1', label: 'Sea-Facing Living & Deck', kind: 'Photo', meta: '1920×1080 · HDR' },
      { id: 'med-2', label: '3 BHK Typical Floor Plan', kind: 'Floor Plan', meta: '1,680 sq.ft Carpet' },
      { id: 'med-3', label: 'Walkthrough & Clubhouse Tour', kind: 'Video Tour', meta: '02:15 HD' },
    ],
  },
  {
    id: 'PR-202',
    name: 'Pali Crest Sky Suites',
    project: 'Pali Crest',
    location: 'Bandra West, Mumbai',
    city: 'Mumbai',
    status: 'active',
    featured: true,
    assignedAgent: 'Aarav Kulkarni',
    ownerName: 'Vikram Sethi',
    ownerPhone: '+91 98211 45901',
    ownerEmail: 'vikram.sethi@sethiholdings.in',
    ownerStatus: 'Verified',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '3 BHK',
    areaSqFt: 1820,
    price: 49000000,
    pricePerSqFt: 26923,
    tokenAmount: 1100000,
    facing: 'North-East',
    floor: '19th of 24 Floors',
    possession: 'Ready to Move',
    reraId: 'P51800051109',
    siteVisits: 9,
    inquiriesCount: 6,
    description:
      'Boutique luxury tower with only two residences per floor, private lift lobby, and rooftop infinity deck.',
    amenities: ['2 Covered Parking', 'Clubhouse & Gym', 'Ready to Move', 'Private Lift Lobby'],
  },
  {
    id: 'PR-203',
    name: 'Palm Meadows Courtyard Villa #18',
    project: 'Palm Meadows',
    location: 'Whitefield, Bengaluru',
    city: 'Bengaluru',
    status: 'active',
    featured: true,
    assignedAgent: 'Vikramjit Nair',
    ownerName: 'Suresh & Kavita Reddy',
    ownerPhone: '+91 98450 88210',
    ownerEmail: 'suresh.reddy@gmail.com',
    ownerStatus: 'Verified',
    interestType: 'Buy',
    propertyType: 'Villa',
    configuration: '4 BHK',
    areaSqFt: 3100,
    price: 32500000,
    pricePerSqFt: 10483,
    tokenAmount: 500000,
    facing: 'East',
    floor: 'G + 1 Independent Villa',
    possession: 'Ready to Move',
    reraId: 'PRM/KA/RERA/1251/446',
    siteVisits: 11,
    inquiriesCount: 7,
    description:
      'Independent gated-community villa with private landscaped courtyard, double-height living room, and walking distance to international schools.',
    amenities: ['Gated Community', 'Private Garden', 'Near International School', 'Swimming Pool'],
  },
  {
    id: 'PR-204',
    name: 'One BKC Corporate Suite 902',
    project: 'One BKC',
    location: 'BKC, Mumbai',
    city: 'Mumbai',
    status: 'active',
    featured: false,
    assignedAgent: 'Priya Menon',
    ownerName: 'Meridian Commercial Trust',
    ownerPhone: '+91 98199 30450',
    ownerEmail: 'leasing@meridiantrust.in',
    ownerStatus: 'Active',
    interestType: 'Rent',
    propertyType: 'Commercial',
    configuration: '2,800 sq.ft',
    areaSqFt: 2800,
    price: 525000,
    pricePerSqFt: 187,
    tokenAmount: 1500000,
    facing: 'North',
    floor: '9th Floor · Tower A',
    possession: 'Immediate',
    reraId: 'P51800019204',
    siteVisits: 6,
    inquiriesCount: 4,
    description:
      'Grade-A commercial office space with 35 workstations, 2 manager cabins, 12-seater boardroom, and 100% DG backup.',
    amenities: ['Grade-A Building', 'Metro Connectivity', '100% Power Backup', 'Cafeteria'],
  },
  {
    id: 'PR-205',
    name: 'Kalpataru Parkview · Tower B',
    project: 'Kalpataru Parkview',
    location: 'Wakad, Pune',
    city: 'Pune',
    status: 'active',
    featured: false,
    assignedAgent: 'Neha Deshmukh',
    ownerName: 'Prashant Gokhale',
    ownerPhone: '+91 97640 12890',
    ownerEmail: 'prashant.gokhale@yahoo.com',
    ownerStatus: 'Verified',
    interestType: 'Buy',
    propertyType: 'Apartment',
    configuration: '2 BHK',
    areaSqFt: 960,
    price: 9400000,
    pricePerSqFt: 9791,
    tokenAmount: 200000,
    facing: 'East',
    floor: '8th of 22 Floors',
    possession: 'Dec 2026',
    reraId: 'P52100049812',
    siteVisits: 18,
    inquiriesCount: 12,
    description:
      'Smart 2 BHK home minutes from Hinjewadi IT Park with podium garden views and strong rental yield.',
    amenities: ['Balcony View', 'Covered Parking', 'RERA Registered', 'Kids Play Area'],
  },
  {
    id: 'PR-206',
    name: 'Pawna Crest NA Estate Plot #12',
    project: 'Pawna Crest Estates',
    location: 'Lonavala / Pawna',
    city: 'Pune',
    status: 'draft',
    featured: false,
    assignedAgent: 'Neha Deshmukh',
    ownerName: 'Sahyadri Landmarks LLP',
    ownerPhone: '+91 98230 55400',
    ownerEmail: 'sales@sahyadrilandmarks.in',
    ownerStatus: 'Pending KYC',
    interestType: 'Invest',
    propertyType: 'Plot',
    configuration: '4,500 sq.ft',
    areaSqFt: 4500,
    price: 16200000,
    pricePerSqFt: 3600,
    tokenAmount: 300000,
    facing: 'South-East (Lake View)',
    floor: 'Corner Plot',
    possession: 'Immediate',
    reraId: 'P52100055301',
    siteVisits: 5,
    inquiriesCount: 3,
    description:
      'Clear-title NA bungalow plot overlooking Pawna Lake with internal tar roads, compound wall, and water/electricity connection.',
    amenities: ['Clear NA Title', 'Road Access', 'Water & Electricity', 'Gated Entry'],
  },
];

export function readProperties(): PropertyItem[] {
  if (typeof window === 'undefined') return DEMO_PROPERTIES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_PROPERTIES);
}

export function writeProperties(list: PropertyItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export function saveProperty(
  payload: Omit<PropertyItem, 'id' | 'siteVisits' | 'inquiriesCount'>,
  opts?: { mode?: 'add' | 'edit'; id?: string }
): PropertyItem {
  const list = readProperties();
  if (opts?.mode === 'edit' && opts.id) {
    const idx = list.findIndex((x) => x.id === opts.id);
    if (idx === -1) throw new Error('Property not found.');
    const updated: PropertyItem = { ...list[idx], ...payload };
    list[idx] = updated;
    writeProperties(list);
    return updated;
  }
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 200);
  const nextNum = Math.max(206, ...nums) + 1;
  const created: PropertyItem = {
    ...payload,
    id: `PR-${nextNum}`,
    siteVisits: 0,
    inquiriesCount: 0,
  };
  writeProperties([created, ...list]);
  return created;
}

export function patchProperty(id: string, patch: Partial<PropertyItem>): PropertyItem | null {
  const list = readProperties();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  writeProperties(list);
  return list[idx];
}

export function removeProperty(id: string) {
  writeProperties(readProperties().filter((x) => x.id !== id));
}
