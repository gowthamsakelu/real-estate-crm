'use client';

import React, { Suspense, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { initials, plural } from '@/lib/lead-store';

type StaffStatus = 'active' | 'pending' | 'inactive';

interface StaffMember {
  id: string;
  empId: string;
  name: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  location: string;
  status: StaffStatus;
  activeLeads: number;
  siteVisits: number;
  dealsClosed: number;
  targetPct: string;
  permissions: Record<string, boolean>;
}

const MODULES = [
  ['leads', 'Leads Management', 'View, create, assign, and update buyer leads'],
  ['deals', 'Deals & Closings', 'Manage negotiations, milestones, and closures'],
  ['properties', 'Properties Inventory', 'Add, edit, and share property listings'],
  ['projects', 'Projects & RERA', 'Manage developer projects and RERA details'],
  ['site_visits', 'Site Visits & Calendar', 'Schedule pickups, visits, and feedback'],
  ['documents', 'Documents & RERA', 'Upload and verify KYC, agreements, and titles'],
  ['settings', 'Staff & Settings', 'Manage team roles, integrations, and branding'],
] as const;

const INITIAL_STAFF: StaffMember[] = [
  {
    id: 'st-1',
    empId: 'EMP-01',
    name: 'Aarav Kulkarni',
    role: 'Sales Head',
    department: 'Residential Luxury',
    phone: '+91 98201 11420',
    email: 'aarav.kulkarni@estateadmin.in',
    location: 'Mumbai HQ (Bandra)',
    status: 'active',
    activeLeads: 18,
    siteVisits: 9,
    dealsClosed: 6,
    targetPct: '112%',
    permissions: { leads: true, deals: true, properties: true, projects: true, site_visits: true, documents: true, settings: true },
  },
  {
    id: 'st-2',
    empId: 'EMP-02',
    name: 'Neha Deshmukh',
    role: 'Property Consultant',
    department: 'Pune & Weekend Homes',
    phone: '+91 98192 44310',
    email: 'neha.deshmukh@estateadmin.in',
    location: 'Pune Office',
    status: 'active',
    activeLeads: 14,
    siteVisits: 7,
    dealsClosed: 4,
    targetPct: '96%',
    permissions: { leads: true, deals: true, properties: true, projects: true, site_visits: true, documents: false, settings: false },
  },
  {
    id: 'st-3',
    empId: 'EMP-03',
    name: 'Vikramjit Nair',
    role: 'Site Visit Coordinator',
    department: 'Bengaluru Villas',
    phone: '+91 97654 22190',
    email: 'vikramjit.nair@estateadmin.in',
    location: 'Bengaluru Hub',
    status: 'active',
    activeLeads: 11,
    siteVisits: 12,
    dealsClosed: 3,
    targetPct: '91%',
    permissions: { leads: true, deals: false, properties: true, projects: true, site_visits: true, documents: false, settings: false },
  },
  {
    id: 'st-4',
    empId: 'EMP-04',
    name: 'Priya Menon',
    role: 'Senior Sales Advisor',
    department: 'Commercial & Luxury',
    phone: '+91 98330 78541',
    email: 'priya.menon@estateadmin.in',
    location: 'Mumbai HQ (BKC)',
    status: 'active',
    activeLeads: 15,
    siteVisits: 8,
    dealsClosed: 5,
    targetPct: '108%',
    permissions: { leads: true, deals: true, properties: true, projects: true, site_visits: true, documents: true, settings: false },
  },
  {
    id: 'st-5',
    empId: 'EMP-05',
    name: 'Kabir Verma',
    role: 'Property Consultant',
    department: 'Thane & Navi Mumbai',
    phone: '+91 98212 66401',
    email: 'kabir.verma@estateadmin.in',
    location: 'Thane Branch',
    status: 'pending',
    activeLeads: 0,
    siteVisits: 0,
    dealsClosed: 0,
    targetPct: '—',
    permissions: { leads: true, deals: false, properties: true, projects: false, site_visits: true, documents: false, settings: false },
  },
];

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Staff Info',
    title: 'Staff Member Details',
    sub: 'Name, role, contact info, and branch.',
    fields: [
      { key: 'name', type: 'text', label: 'Full name', placeholder: 'e.g. Kabir Verma', max: 100 },
      { key: 'role', type: 'select', label: 'Role', options: ['Sales Head', 'Senior Sales Advisor', 'Property Consultant', 'Site Visit Coordinator'], half: true },
      { key: 'status', type: 'chips', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'pending', label: 'Pending' }, { value: 'inactive', label: 'Inactive' }] },
      { key: 'phone', type: 'tel', label: 'Phone', placeholder: '+91 98212 66401', max: 30, half: true },
      { key: 'email', type: 'email', label: 'Email', placeholder: 'name@estateadmin.in', max: 140, half: true },
      { key: 'department', type: 'text', label: 'Portfolio / Team', placeholder: 'e.g. Residential Luxury', max: 80, half: true },
      { key: 'location', type: 'text', label: 'Office / Branch', placeholder: 'e.g. Mumbai HQ', max: 80, half: true },
    ],
  },
];

function StaffContent() {
  const { showToast } = useShell();
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: StaffMember | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  const togglePerm = (memberId: string, modKey: string) => {
    setStaff((prev) =>
      prev.map((m) =>
        m.id === memberId ? { ...m, permissions: { ...m.permissions, [modKey]: !m.permissions[modKey] } } : m
      )
    );
    showToast('Permission updated.');
  };

  const openWhatsApp = (phone: string) => {
    const digits = phone.replace(/\D+/g, '');
    if (digits) window.open(`https://wa.me/${digits}`, '_blank', 'noopener');
  };

  return (
    <>
      <SplitPage<StaffMember>
        pageKey="staff"
        listTitle="Sales & Operations Staff"
        pluralLabel="Staff"
        addLabel="Add Staff"
        searchPlaceholder="Search name, role, branch..."
        subtitle={(list) => `${plural(list.length, 'member')} · ${list.filter((s) => s.status === 'active').length} active`}
        items={staff}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        onCallRow={(m) => {
          if (m.phone) window.location.href = `tel:${m.phone.replace(/\s+/g, '')}`;
        }}
        onWhatsAppRow={(m) => openWhatsApp(m.phone)}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'active', label: 'Active', test: (i) => i.status === 'active' },
          { key: 'pending', label: 'Pending', test: (i) => i.status === 'pending' },
          { key: 'inactive', label: 'Inactive', test: (i) => i.status === 'inactive' },
        ]}
        filterAllLabel="All Roles"
        filterOptions={['Sales Head', 'Senior Sales Advisor', 'Property Consultant', 'Site Visit Coordinator'].map((r) => ({ value: r, label: r }))}
        filterTest={(i, val) => i.role === val}
        searchText={(i) => `${i.empId} ${i.name} ${i.role} ${i.department} ${i.location} ${i.phone}`}
        renderRow={(i) => ({
          tile: initials(i.name),
          name: i.name,
          pill: <Pill kind={i.status} label={i.status === 'active' ? 'Active' : i.status === 'pending' ? 'Pending' : 'Inactive'} />,
          sub: `${i.role} · ${i.department}`,
          meta: `${i.location} • ${i.activeLeads} Leads · ${i.dealsClosed} Deals`,
        })}
        renderDetail={(i) => ({
          head: {
            avatar: initials(i.name),
            title: i.name,
            pill: <Pill kind={i.status} label={i.status === 'active' ? 'Active' : i.status === 'pending' ? 'Pending' : 'Inactive'} />,
            subtitle: `${i.role} · ${i.department}`,
            chips: [
              { icon: 'pin', text: i.location },
              { icon: 'phone', text: i.phone },
              { icon: 'chart', text: `Target: ${i.targetPct}` },
            ],
          },
          tabs: [
            { key: 'overview', label: 'Overview' },
            { key: 'permissions', label: 'Permissions' },
          ],
          body: (tab) =>
            tab === 'permissions' ? (
              <DetailCard icon="cog" title="CRM Module Access">
                {MODULES.map(([key, label, hint]) => {
                  const on = !!i.permissions[key];
                  return (
                    <div key={key} className="sp-toggle-row">
                      <div className="sp-toggle-text">
                        <b>{label}</b>
                        <small>{hint}</small>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={label}
                        className={`bld-switch sp-switch ${on ? 'is-on' : ''}`}
                        onClick={() => togglePerm(i.id, key)}
                      >
                        <span className="bld-switch-knob" />
                      </button>
                    </div>
                  );
                })}
              </DetailCard>
            ) : (
              <>
                <StatRow
                  cards={[
                    { icon: 'userPlus', label: 'Active Leads', value: String(i.activeLeads), tone: 'blue' },
                    { icon: 'pin', label: 'Site Visits', value: String(i.siteVisits), tone: 'amber' },
                    { icon: 'briefcase', label: 'Deals Closed', value: String(i.dealsClosed), tone: 'green' },
                    { icon: 'chart', label: 'Target', value: i.targetPct, tone: 'purple' },
                  ]}
                />
                <DetailCard icon="user" title="Staff Profile & Contact">
                  <DetailGrid
                    pairs={[
                      ['Employee ID', i.empId],
                      ['Full Name', i.name],
                      ['Role', i.role],
                      ['Department', i.department],
                      ['Phone', i.phone],
                      ['Email', i.email],
                      ['Branch', i.location],
                      ['Status', i.status],
                    ]}
                  />
                </DetailCard>
              </>
            ),
          foot: {
            primary: { label: 'Edit Staff', icon: 'edit', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
            quick: [
              {
                label: 'Call',
                icon: 'phone',
                tone: 'call',
                onClick: () => {
                  if (i.phone) window.location.href = `tel:${i.phone.replace(/\s+/g, '')}`;
                },
              },
              { label: 'WhatsApp', icon: 'whatsapp', tone: 'msg', onClick: () => openWhatsApp(i.phone) },
              {
                label: 'Email',
                icon: 'mail',
                tone: 'fwd',
                onClick: () => {
                  if (i.email) window.location.href = `mailto:${i.email}`;
                },
              },
              { label: 'More', icon: 'more', tone: 'more', onClick: () => {} },
            ],
          },
        })}
        rowMenu={(i) => [
          { key: 'toggle', label: i.status === 'active' ? 'Deactivate' : 'Activate', icon: 'checkCircle' },
          { key: 'edit', label: 'Edit Staff', icon: 'edit' },
          { key: 'delete', label: 'Remove Staff', icon: 'trash', danger: true },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'toggle') {
            const nextStatus: StaffStatus = item.status === 'active' ? 'inactive' : 'active';
            setStaff((prev) => prev.map((s) => (s.id === item.id ? { ...s, status: nextStatus } : s)));
            showToast(`${item.name} marked ${nextStatus}.`);
          } else if (key === 'edit') {
            setWizard({ open: true, mode: 'edit', record: item });
          } else if (key === 'delete') {
            setDeleteTarget(item);
          }
        }}
      />

      <WizardModal
        key={`st-${wizard.mode}-${wizard.record?.id || 'new'}-${wizard.open}`}
        open={wizard.open}
        mode={wizard.mode}
        noun="staff member"
        requiredKey="name"
        required={['name', 'phone']}
        steps={WIZARD_STEPS}
        initialValues={
          wizard.record
            ? {
                name: wizard.record.name,
                role: wizard.record.role,
                status: wizard.record.status,
                phone: wizard.record.phone,
                email: wizard.record.email,
                department: wizard.record.department,
                location: wizard.record.location,
              }
            : { name: '', role: 'Property Consultant', status: 'active' as StaffStatus, phone: '', email: '', department: '', location: 'Mumbai HQ' }
        }
        preview={(v) => ({ title: v.name.trim() || 'New staff member', lines: [v.role, v.department, v.location] })}
        onSave={(v, mode) => {
          if (mode === 'edit' && wizard.record) {
            setStaff((prev) => prev.map((s) => (s.id === wizard.record!.id ? { ...s, ...v } : s)));
            showToast('Staff updated.');
          } else {
            const next: StaffMember = {
              id: `st-${Date.now()}`,
              empId: `EMP-0${staff.length + 1}`,
              name: v.name.trim(),
              role: v.role,
              department: v.department.trim() || 'Sales',
              phone: v.phone.trim(),
              email: v.email.trim(),
              location: v.location.trim() || 'Mumbai HQ',
              status: v.status,
              activeLeads: 0,
              siteVisits: 0,
              dealsClosed: 0,
              targetPct: '—',
              permissions: { leads: true, deals: false, properties: true, projects: true, site_visits: true, documents: false, settings: false },
            };
            setStaff((prev) => [next, ...prev]);
            showToast('Staff member added.');
          }
          setWizard({ open: false, mode: 'add', record: null });
        }}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Remove ${deleteTarget?.name || 'this staff member'}?`}
        text="This removes the member from the CRM staff directory."
        confirm="Remove"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          setStaff((prev) => prev.filter((s) => s.id !== deleteTarget.id));
          setDeleteTarget(null);
          showToast('Staff member removed.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function StaffPage() {
  return (
    <Suspense fallback={null}>
      <StaffContent />
    </Suspense>
  );
}
