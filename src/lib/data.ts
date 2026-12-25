export interface AssigneePerson {
  id: string;
  name: string;
  sub: string;
  hay: string;
  phone: string;
  role: string;
  badge?: string;
  n: number;
}

export const TEAM_MEMBERS: AssigneePerson[] = [
  { id: 'st-1', name: 'Aarav Kulkarni', sub: 'Senior Sales Advisor • +91 98201 11420', hay: 'Senior Sales Advisor', phone: '+91 98201 11420', role: 'Senior Sales Advisor', badge: '9 Leads', n: 9 },
  { id: 'st-2', name: 'Neha Deshmukh', sub: 'Property Consultant • +91 98192 44310', hay: 'Property Consultant', phone: '+91 98192 44310', role: 'Property Consultant', badge: '6 Leads', n: 6 },
  { id: 'st-3', name: 'Vikramjit Nair', sub: 'Site Visit Coordinator • +91 97654 22190', hay: 'Site Visit Coordinator', phone: '+91 97654 22190', role: 'Site Visit Coordinator', badge: '4 Leads', n: 4 },
  { id: 'st-4', name: 'Priya Menon', sub: 'Luxury Portfolio Lead • +91 98330 78541', hay: 'Luxury Portfolio Lead', phone: '+91 98330 78541', role: 'Luxury Portfolio Lead', badge: '7 Leads', n: 7 },
];

export const CHANNEL_PARTNERS: AssigneePerson[] = [
  { id: 'cp-1', name: 'Apex Realty Partners', sub: 'Channel Partner · South & Central • +91 98210 55412', hay: 'Channel Partner', phone: '+91 98210 55412', role: 'Channel Partner', n: 0 },
  { id: 'cp-2', name: 'Skyline PropTech Advisory', sub: 'Channel Partner · Commercial • +91 98111 33980', hay: 'Channel Partner', phone: '+91 98111 33980', role: 'Channel Partner', n: 0 },
];

export const CONTACTS_LIST: AssigneePerson[] = [
  { id: 'ct-1', name: 'Rohan Joshi', sub: 'Home Loan Advisor • +91 98204 66711', hay: 'Home Loan Advisor', phone: '+91 98204 66711', role: 'Home Loan Advisor', n: 0 },
  { id: 'ct-2', name: 'Meera Iyer', sub: 'RERA Legal & Documentation • +91 98450 90123', hay: 'RERA Legal & Documentation', phone: '+91 98450 90123', role: 'RERA Legal & Documentation', n: 0 },
];
