'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, EditButton, HighlightsCard, OverviewCard, Pill, RecordList, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { openWhatsApp } from '@/lib/contact';
import { Icon } from '@/lib/icons';
import { initials, moneyShort, plural, readLeads, STAGE_MAP } from '@/lib/lead-store';
import { readProperties } from '@/lib/property-store';
import {
  patchProject,
  PROJECT_STATUS_MAP,
  readProjects,
  removeProject,
  saveProject,
  type ProjectItem,
  type ProjectStatus,
} from '@/lib/project-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Basics',
    title: 'Project Basics',
    sub: 'Project name, developer, micro-market, and launch stage.',
    fields: [
      { key: 'name', type: 'text', label: 'Project name', placeholder: 'e.g. Bayview Residences', max: 120 },
      { key: 'developer', type: 'text', label: 'Developer / Builder', placeholder: 'e.g. Rustomjee Group', max: 120, half: true },
      { key: 'city', type: 'text', label: 'City', placeholder: 'e.g. Mumbai', max: 80, half: true },
      { key: 'location', type: 'text', label: 'Micro-market / Locality', placeholder: 'e.g. Bandra West, Mumbai', max: 140 },
      {
        key: 'status',
        type: 'chips',
        label: 'Status',
        options: [
          { value: 'ready', label: 'Ready to Move' },
          { value: 'under_construction', label: 'Under Construction' },
          { value: 'new_launch', label: 'New Launch' },
        ],
      },
      { key: 'propertyType', type: 'chips', label: 'Property type', options: ['Apartment', 'Villa', 'Plot', 'Commercial'] },
    ],
  },
  {
    label: 'Specs & RERA',
    title: 'Inventory, Pricing & RERA',
    sub: 'Unit counts, starting price, possession, and RERA registration.',
    fields: [
      { key: 'configurations', type: 'text', label: 'Configurations', placeholder: 'e.g. 3 & 4 BHK', max: 80, half: true },
      { key: 'startingPrice', type: 'number', label: 'Starting price (₹)', placeholder: 'e.g. 44000000', max: 12, half: true },
      { key: 'totalUnits', type: 'number', label: 'Total units', placeholder: 'e.g. 84', max: 6, half: true },
      { key: 'availableUnits', type: 'number', label: 'Available units', placeholder: 'e.g. 12', max: 6, half: true },
      { key: 'towers', type: 'text', label: 'Towers / Scale', placeholder: 'e.g. 2 Towers · 28 Floors', max: 100, half: true },
      { key: 'possession', type: 'text', label: 'Possession', placeholder: 'e.g. Ready to Move', max: 80, half: true },
      { key: 'reraId', type: 'text', label: 'RERA ID', placeholder: 'e.g. P51800048210', max: 80 },
    ],
  },
  {
    label: 'Overview',
    title: 'Overview & Amenities',
    sub: 'Project highlights and amenities for your sales team.',
    fields: [
      { key: 'description', type: 'textarea', label: 'Project overview', placeholder: 'Describe the project highlights, connectivity, and positioning...', rows: 4, max: 1500 },
      { key: 'amenities', type: 'list', label: 'Project amenities', placeholder: 'e.g. Infinity Pool', addLabel: 'Add amenity' },
    ],
  },
];

const BLANK_FORM = {
  name: '',
  developer: '',
  city: '',
  location: '',
  status: 'new_launch' as ProjectStatus,
  featured: true,
  propertyType: 'Apartment' as ProjectItem['propertyType'],
  configurations: '',
  totalUnits: '',
  availableUnits: '',
  startingPrice: '',
  towers: '',
  possession: '',
  reraId: '',
  description: '',
  amenities: [] as string[],
};

function toFormValues(p: ProjectItem) {
  return {
    name: p.name,
    developer: p.developer,
    city: p.city,
    location: p.location,
    status: p.status,
    featured: !!p.featured,
    propertyType: p.propertyType,
    configurations: p.configurations,
    totalUnits: String(p.totalUnits || ''),
    availableUnits: String(p.availableUnits || ''),
    startingPrice: String(p.startingPrice || ''),
    towers: p.towers || '',
    possession: p.possession || '',
    reraId: p.reraId || '',
    description: p.description || '',
    amenities: [...(p.amenities || [])],
  };
}

function ProjectsContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: ProjectItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);

  const reload = useCallback(() => {
    setProjects(readProjects());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const cityOptions = useMemo(() => {
    const cities = [...new Set(projects.map((p) => p.city).filter(Boolean))].sort();
    return cities.map((c) => ({ value: c, label: c }));
  }, [projects]);

  const handleSave = (v: typeof BLANK_FORM, mode: 'add' | 'edit') => {
    saveProject(
      {
        name: v.name.trim(),
        developer: v.developer.trim(),
        city: v.city.trim(),
        location: v.location.trim(),
        status: v.status || 'new_launch',
        featured: !!v.featured,
        propertyType: v.propertyType || 'Apartment',
        configurations: v.configurations.trim(),
        totalUnits: Number(v.totalUnits) || 0,
        availableUnits: Number(v.availableUnits) || 0,
        startingPrice: Number(v.startingPrice) || 0,
        towers: v.towers.trim(),
        possession: v.possession.trim(),
        reraId: v.reraId.trim(),
        description: v.description.trim(),
        amenities: (v.amenities || []).map((x) => x.trim()).filter(Boolean),
      },
      { mode, id: wizard.record?.id }
    );
    reload();
    setWizard({ open: false, mode: 'add', record: null });
    showToast(mode === 'edit' ? 'Project updated.' : 'Project added.');
  };

  return (
    <>
      <SplitPage<ProjectItem>
        pageKey="projects"
        listTitle="Projects"
        pluralLabel="Projects"
        singularLabel="Project"
        loading={loading}
        addLabel="Add Project"
        searchPlaceholder="Search project, developer, RERA..."
        subtitle={(items) => `${plural(items.length, 'project')}, ${plural(items.reduce((n, p) => n + p.availableUnits, 0), 'unit')} open`}
        items={projects}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'ready', label: 'Ready', test: (i) => i.status === 'ready' },
          { key: 'under_construction', label: 'Construction', test: (i) => i.status === 'under_construction' },
          { key: 'new_launch', label: 'New Launch', test: (i) => i.status === 'new_launch' },
        ]}
        filterAllLabel="All cities"
        filterOptions={cityOptions}
        filterTest={(i, val) => i.city === val}
        searchText={(i) => `${i.id} ${i.name} ${i.developer} ${i.location} ${i.city} ${i.reraId} ${i.configurations}`}
        renderRow={(i) => {
          const st = PROJECT_STATUS_MAP[i.status] || PROJECT_STATUS_MAP.ready;
          return {
            tile: initials(i.name),
            name: i.name,
            pill: <Pill kind={st.pill} label={st.label} />,
            sub: [i.developer, i.location].filter(Boolean).join(', '),
            meta: [`From ${moneyShort(i.startingPrice)}`, `${plural(i.availableUnits, 'unit')} open`],
          };
        }}
        renderDetail={(i) => {
          const st = PROJECT_STATUS_MAP[i.status] || PROJECT_STATUS_MAP.ready;
          const units = readProperties().filter((p) => p.project.toLowerCase() === i.name.toLowerCase());
          const matchedLeads = readLeads().filter(
            (l) =>
              l.propertyType === i.propertyType ||
              (i.city && (l.preferredLocation.toLowerCase().includes(i.city.toLowerCase()) || l.city.toLowerCase() === i.city.toLowerCase()))
          );
          return {
            head: {
              avatar: <Icon name="layers" size={24} stroke={2} />,
              title: i.name,
              pill: <Pill kind={st.pill} label={st.label} />,
              subtitle: [i.developer, i.location].filter(Boolean).join(', '),
              chips: [
                { icon: 'building', text: i.configurations || i.propertyType },
                { icon: 'rupee', text: `From ${moneyShort(i.startingPrice)}` },
                { icon: 'note', text: i.reraId ? `RERA ${i.reraId}` : 'RERA pending' },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'units', label: `Units (${units.length})` },
              { key: 'leads', label: `Leads (${matchedLeads.length})` },
            ],
            body: (tab) => {
              if (tab === 'units') {
                return (
                  <DetailCard icon="building" title="Listed units">
                    <RecordList
                      empty="No properties are listed under this project yet."
                      rows={units.map((u) => ({
                        id: u.id,
                        icon: 'building',
                        title: u.name,
                        sub: `${u.configuration}, ${u.areaSqFt.toLocaleString('en-IN')} sq.ft, ${u.possession}`,
                        value: moneyShort(u.price),
                        right: <small>{u.status === 'active' ? 'Active' : 'Draft'}</small>,
                        href: `/properties?selected=${encodeURIComponent(u.id)}`,
                      }))}
                    />
                  </DetailCard>
                );
              }
              if (tab === 'leads') {
                return (
                  <DetailCard icon="users" title="Matching leads">
                    <RecordList
                      empty="No leads match this project's type or city yet."
                      rows={matchedLeads.map((l) => ({
                        id: l.id,
                        letters: initials(l.name),
                        title: l.name,
                        sub: `${l.configuration} ${l.propertyType}, ${l.preferredLocation}`,
                        right: (
                          <>
                            <Pill kind={STAGE_MAP[l.status].pill} label={STAGE_MAP[l.status].label} />
                            <small>{l.assignedToName || 'Unassigned'}</small>
                          </>
                        ),
                        href: `/leads?selected=${encodeURIComponent(l.id)}`,
                      }))}
                    />
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { label: 'Starting price', value: moneyShort(i.startingPrice) },
                      { label: 'Units open', value: String(i.availableUnits) },
                      { label: 'Total units', value: String(i.totalUnits) },
                      { label: 'Matching leads', value: String(matchedLeads.length) },
                    ]}
                  />
                  <DetailCard
                    icon="layers"
                    title="Specifications"
                    right={<EditButton what="project" onClick={() => setWizard({ open: true, mode: 'edit', record: i })} />}
                  >
                    <DetailGrid
                      pairs={[
                        ['Developer', i.developer],
                        ['Location', i.location],
                        ['Property Type', i.propertyType],
                        ['Configurations', i.configurations],
                        ['Towers / Scale', i.towers],
                        ['Possession', i.possession],
                        ['RERA ID', i.reraId],
                        ['Status', st.label],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.description} title="Overview" />
                  <HighlightsCard items={i.amenities} title="Amenities" />
                </>
              );
            },
            foot: {
              primary: { label: 'View Properties', icon: 'building', onClick: () => router.push(`/properties?project=${encodeURIComponent(i.name)}`) },
              quick: [
                { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
                { label: 'Site Visit', icon: 'calendar', tone: 'call', onClick: () => router.push(`/site-visits?schedule=${encodeURIComponent(i.name)}&location=${encodeURIComponent(i.location)}`) },
                {
                  label: 'Share',
                  icon: 'whatsapp',
                  tone: 'msg',
                  onClick: () =>
                    openWhatsApp('', `*${i.name}* by ${i.developer}\nLocation: ${i.location}\nConfigs: ${i.configurations}\nStarting: ${moneyShort(i.startingPrice)}\nRERA: ${i.reraId}`),
                },
              ],
            },
          };
        }}
        rowMenu={(i) =>
          [
            { key: 'ready', label: 'Mark Ready to Move', icon: 'checkCircle' },
            { key: 'under_construction', label: 'Mark Under Construction', icon: 'clock' },
            { key: 'new_launch', label: 'Mark New Launch', icon: 'star' },
            { key: 'edit', label: 'Edit Project', icon: 'edit' },
            { key: 'delete', label: 'Delete Project', icon: 'trash', danger: true },
          ].filter((m) => m.key !== i.status)
        }
        onRowMenu={(key, item) => {
          if (key === 'ready' || key === 'under_construction' || key === 'new_launch') {
            patchProject(item.id, { status: key });
            reload();
            showToast(`Project marked ${PROJECT_STATUS_MAP[key].label}.`);
            return;
          }
          if (key === 'edit') return setWizard({ open: true, mode: 'edit', record: item });
          if (key === 'delete') return setDeleteTarget(item);
        }}
      />

      <WizardModal
        key={`${wizard.mode}-${wizard.record?.id || 'new'}-${wizard.open}`}
        open={wizard.open}
        mode={wizard.mode}
        noun="project"
        requiredKey="name"
        required={['name', 'location']}
        steps={WIZARD_STEPS}
        initialValues={wizard.record ? toFormValues(wizard.record) : BLANK_FORM}
        preview={(v) => ({
          title: v.name.trim() || 'Untitled project',
          lines: [v.developer, v.location, v.startingPrice ? `From ${moneyShort(Number(v.startingPrice))}` : ''],
        })}
        onSave={handleSave}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'this project'}?`}
        text="This removes the project from your Real Estate CRM."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          removeProject(deleteTarget.id);
          setDeleteTarget(null);
          reload();
          showToast('Project deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={null}>
      <ProjectsContent />
    </Suspense>
  );
}
