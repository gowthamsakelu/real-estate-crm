export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: string;
  kind: 'page' | 'soon';
  badgeId?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    title: 'Menu',
    items: [
      { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: 'grid', kind: 'page' },
      { key: 'leads', label: 'Leads', href: '/leads', icon: 'userPlus', kind: 'page', badgeId: 'sidebar-leads-badge' },
      { key: 'deals', label: 'Deals', href: '/deals', icon: 'briefcase', kind: 'page' },
      { key: 'site-visits', label: 'Site Visits', href: '/site-visits', icon: 'pin', kind: 'page' },
      { key: 'calendar', label: 'Calendar', href: '/calendar', icon: 'calendar', kind: 'page' },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { key: 'properties', label: 'Properties', href: '/properties', icon: 'building', kind: 'page' },
      { key: 'projects', label: 'Projects', href: '/projects', icon: 'layers', kind: 'page' },
    ],
  },
  {
    title: 'Management',
    items: [
      { key: 'follow-ups', label: 'Follow-ups', href: '/follow-ups', icon: 'clock', kind: 'page' },
      { key: 'sequences', label: 'Sequences', href: '/sequences', icon: 'mail', kind: 'page' },
      { key: 'documents', label: 'Documents & RERA', href: '/documents', icon: 'note', kind: 'page' },
      { key: 'reports', label: 'Reports', href: '/reports', icon: 'chart', kind: 'page' },
      { key: 'staff', label: 'Staff', href: '/staff', icon: 'users', kind: 'page' },
    ],
  },
  {
    title: 'System',
    items: [
      { key: 'integrations', label: 'Integrations', href: '/integrations', icon: 'sparkles', kind: 'soon' },
      { key: 'settings', label: 'Settings', href: '/settings', icon: 'cog', kind: 'soon' },
      { key: 'profile', label: 'Profile', href: '/profile', icon: 'user', kind: 'soon' },
    ],
  },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);
export const navItem = (key: string) => NAV_ITEMS.find((i) => i.key === key) || null;
export const BOTTOM_BAR = ['dashboard', 'leads', 'deals', 'properties'];
