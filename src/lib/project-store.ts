import { emitStoreChange } from './store-events';

export type ProjectStatus = 'ready' | 'under_construction' | 'new_launch';

export interface ProjectItem {
  id: string;
  name: string;
  developer: string;
  location: string;
  city: string;
  status: ProjectStatus;
  featured: boolean;
  propertyType: 'Apartment' | 'Villa' | 'Plot' | 'Commercial';
  configurations: string;
  totalUnits: number;
  availableUnits: number;
  startingPrice: number;
  possession: string;
  reraId: string;
  towers: string;
  description: string;
  amenities: string[];
}

export const PROJECT_STATUS_MAP: Record<ProjectStatus, { label: string; pill: string }> = {
  ready: { label: 'Ready to Move', pill: 'active' },
  under_construction: { label: 'Under Construction', pill: 'warm' },
  new_launch: { label: 'New Launch', pill: 'scheduled' },
};

const STORAGE_KEY = 'estate_crm_projects_v1';

export const DEMO_PROJECTS: ProjectItem[] = [
  {
    id: 'PJ-01',
    name: 'Bayview Residences',
    developer: 'Rustomjee Group',
    location: 'Bandra West, Mumbai',
    city: 'Mumbai',
    status: 'ready',
    featured: true,
    propertyType: 'Apartment',
    configurations: '3 & 4 BHK',
    totalUnits: 84,
    availableUnits: 12,
    startingPrice: 44000000,
    possession: 'Ready to Move',
    reraId: 'P51800048210',
    towers: '2 Towers · 28 Floors',
    description:
      'Flagship sea-facing residential development off Pali Hill offering low-density luxury living, double-height sky lounge, and 3-level basement parking.',
    amenities: ['Infinity Pool', 'Sky Lounge', 'Clubhouse & Gym', '24x7 Concierge', 'EV Charging', 'Vastu Compliant'],
  },
  {
    id: 'PJ-02',
    name: 'Pali Crest',
    developer: 'Sunteck Realty',
    location: 'Bandra West, Mumbai',
    city: 'Mumbai',
    status: 'ready',
    featured: true,
    propertyType: 'Apartment',
    configurations: '3 BHK',
    totalUnits: 48,
    availableUnits: 7,
    startingPrice: 48000000,
    possession: 'Ready to Move',
    reraId: 'P51800051109',
    towers: '1 Boutique Tower · 24 Floors',
    description:
      'Boutique two-apartments-per-floor residences with private lift lobbies and panoramic Arabian Sea views.',
    amenities: ['Private Lift Lobby', 'Rooftop Deck', '2 Covered Parking', 'Biometric Access'],
  },
  {
    id: 'PJ-03',
    name: 'Palm Meadows',
    developer: 'Adarsh Developers',
    location: 'Whitefield, Bengaluru',
    city: 'Bengaluru',
    status: 'ready',
    featured: true,
    propertyType: 'Villa',
    configurations: '4 BHK Villas',
    totalUnits: 120,
    availableUnits: 9,
    startingPrice: 31000000,
    possession: 'Ready to Move',
    reraId: 'PRM/KA/RERA/1251/446',
    towers: 'Gated Villa Enclave · 38 Acres',
    description:
      'Lush gated villa community in Whitefield with tree-lined avenues, 30,000 sq.ft clubhouse, tennis courts, and proximity to top international schools.',
    amenities: ['Gated Community', '30,000 sq.ft Clubhouse', 'Tennis & Squash', 'Private Gardens'],
  },
  {
    id: 'PJ-04',
    name: 'One BKC',
    developer: 'Radius Developers',
    location: 'BKC, Mumbai',
    city: 'Mumbai',
    status: 'ready',
    featured: false,
    propertyType: 'Commercial',
    configurations: 'Grade-A Offices',
    totalUnits: 64,
    availableUnits: 8,
    startingPrice: 450000,
    possession: 'Immediate',
    reraId: 'P51800019204',
    towers: '3 Commercial Wings · 18 Floors',
    description:
      'LEED Gold certified Grade-A commercial hub in Bandra Kurla Complex with high-speed destination-controlled elevators and metro access.',
    amenities: ['LEED Gold Certified', '100% Power Backup', 'Metro Connectivity', 'Executive Cafeteria'],
  },
  {
    id: 'PJ-05',
    name: 'Kalpataru Parkview',
    developer: 'Kalpataru Ltd.',
    location: 'Wakad, Pune',
    city: 'Pune',
    status: 'under_construction',
    featured: false,
    propertyType: 'Apartment',
    configurations: '2 & 3 BHK',
    totalUnits: 240,
    availableUnits: 54,
    startingPrice: 8800000,
    possession: 'Dec 2026',
    reraId: 'P52100049812',
    towers: '4 Towers · 22 Floors',
    description:
      'Family-friendly residential township minutes from Hinjewadi IT Park with 2.5 acres of central podium greens.',
    amenities: ['Central Podium Park', 'Co-working Lounge', 'Kids Play Zone', 'RERA Registered'],
  },
  {
    id: 'PJ-06',
    name: 'Pawna Crest Estates',
    developer: 'Sahyadri Landmarks',
    location: 'Lonavala / Pawna',
    city: 'Pune',
    status: 'new_launch',
    featured: false,
    propertyType: 'Plot',
    configurations: 'NA Plots (3,500–6,000 sq.ft)',
    totalUnits: 45,
    availableUnits: 22,
    startingPrice: 13500000,
    possession: 'Immediate',
    reraId: 'P52100055301',
    towers: '22-Acre Lakefront Layout',
    description:
      'Clear-title NA bungalow plots overlooking Pawna Lake with underground cabling, internal concrete roads, and 24x7 gated security.',
    amenities: ['Clear NA Title', 'Lakefront View', 'Underground Utilities', 'Gated Entry'],
  },
];

export function readProjects(): ProjectItem[] {
  if (typeof window === 'undefined') return DEMO_PROJECTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return structuredClone(DEMO_PROJECTS);
}

export function writeProjects(list: ProjectItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    emitStoreChange();
  } catch {
    /* ignore */
  }
}

export function saveProject(
  payload: Omit<ProjectItem, 'id'>,
  opts?: { mode?: 'add' | 'edit'; id?: string }
): ProjectItem {
  const list = readProjects();
  if (opts?.mode === 'edit' && opts.id) {
    const idx = list.findIndex((x) => x.id === opts.id);
    if (idx === -1) throw new Error('Project not found.');
    const updated: ProjectItem = { ...list[idx], ...payload };
    list[idx] = updated;
    writeProjects(list);
    return updated;
  }
  const nums = list.map((x) => Number(String(x.id).replace(/\D+/g, '')) || 1);
  const nextNum = Math.max(6, ...nums) + 1;
  const created: ProjectItem = {
    ...payload,
    id: `PJ-${String(nextNum).padStart(2, '0')}`,
  };
  writeProjects([created, ...list]);
  return created;
}

export function patchProject(id: string, patch: Partial<ProjectItem>): ProjectItem | null {
  const list = readProjects();
  const idx = list.findIndex((x) => x.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  writeProjects(list);
  return list[idx];
}

export function removeProject(id: string) {
  writeProjects(readProjects().filter((x) => x.id !== id));
}
