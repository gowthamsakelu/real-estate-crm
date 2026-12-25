'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, HighlightsCard, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Icon } from '@/lib/icons';
import { initials, money, moneyShort, plural, readLeads } from '@/lib/lead-store';
import { patchProperty, readProperties, removeProperty, saveProperty, type PropertyItem, type PropertyStatus } from '@/lib/property-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Basics',
    title: 'Property Basics',
    sub: 'Title, project, micro-market, and listing status.',
    fields: [
      { key: 'name', type: 'text', label: 'Property title', placeholder: 'e.g. Bayview Residences · 14th Floor', max: 120 },
      { key: 'project', type: 'text', label: 'Project / Society', placeholder: 'e.g. Bayview Residences', max: 120, half: true },
      { key: 'assignedAgent', type: 'text', label: 'Assigned agent', placeholder: 'e.g. Aarav Kulkarni', max: 80, half: true },
      { key: 'city', type: 'text', label: 'City', placeholder: 'e.g. Mumbai', max: 80, half: true },
      { key: 'location', type: 'text', label: 'Micro-market / Locality', placeholder: 'e.g. Bandra West, Mumbai', max: 140, half: true },
      {
        key: 'status',
        type: 'chips',
        label: 'Status',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'draft', label: 'Draft' },
        ],
      },
      { key: 'interestType', type: 'chips', label: 'Listing for', options: ['Buy', 'Rent', 'Invest'] },
      { key: 'propertyType', type: 'chips', label: 'Property type', options: ['Apartment', 'Villa', 'Plot', 'Commercial', 'Penthouse'] },
    ],
  },
  {
    label: 'Specs & Price',
    title: 'Specifications & Pricing',
    sub: 'Configuration, area, floor, RERA, and pricing details.',
    fields: [
      { key: 'configuration', type: 'text', label: 'Configuration', placeholder: 'e.g. 3 BHK', max: 60, half: true },
      { key: 'areaSqFt', type: 'number', label: 'Carpet / Plot area (sq.ft)', placeholder: 'e.g. 1680', max: 8, half: true },
      { key: 'price', type: 'number', label: 'Asking price (₹)', placeholder: 'e.g. 46500000', max: 12, half: true },
      { key: 'tokenAmount', type: 'number', label: 'Token / Booking amount (₹)', placeholder: 'e.g. 1000000', max: 12, half: true },
      { key: 'floor', type: 'text', label: 'Floor / Unit', placeholder: 'e.g. 14th of 28 Floors', max: 80, half: true },
      { key: 'facing', type: 'text', label: 'Facing', placeholder: 'e.g. West (Sea Facing)', max: 80, half: true },
      { key: 'possession', type: 'text', label: 'Possession', placeholder: 'e.g. Ready to Move', max: 80, half: true },
      { key: 'reraId', type: 'text', label: 'RERA ID', placeholder: 'e.g. P51800048210', max: 80, half: true },
    ],
  },
  {
    label: 'Overview',
    title: 'Overview, Owner & Amenities',
    sub: 'Owner contact details, description, and key amenities.',
    fields: [
      { key: 'ownerName', type: 'text', label: 'Owner name', placeholder: 'e.g. Rajeshwari Khanna', max: 100, half: true },
      { key: 'ownerPhone', type: 'tel', label: 'Owner contact number', placeholder: '+91 98200 71234', max: 30, half: true },
      { key: 'ownerEmail', type: 'email', label: 'Owner email ID', placeholder: 'owner@example.com', max: 140, half: true },
      { key: 'ownerStatus', type: 'select', label: 'Owner status', options: ['Verified', 'Active', 'Pending KYC'], half: true },
      { key: 'description', type: 'textarea', label: 'Property overview', placeholder: 'Describe layout, finishes, views, and connectivity...', rows: 4, max: 1500 },
      { key: 'amenities', type: 'list', label: 'Amenities & highlights', placeholder: 'e.g. 2 Covered Parking', addLabel: 'Add amenity' },
    ],
  },
];

const BLANK_FORM = {
  name: '',
  project: '',
  city: '',
  location: '',
  status: 'active' as PropertyStatus,
  featured: true,
  assignedAgent: 'Aarav Kulkarni',
  ownerName: '',
  ownerPhone: '',
  ownerEmail: '',
  ownerStatus: 'Verified' as NonNullable<PropertyItem['ownerStatus']>,
  interestType: 'Buy' as PropertyItem['interestType'],
  propertyType: 'Apartment' as PropertyItem['propertyType'],
  configuration: '',
  areaSqFt: '',
  price: '',
  tokenAmount: '',
  floor: '',
  facing: '',
  possession: 'Ready to Move',
  reraId: '',
  description: '',
  amenities: [] as string[],
};

function toFormValues(p: PropertyItem) {
  return {
    name: p.name || '',
    project: p.project || '',
    city: p.city || '',
    location: p.location || '',
    status: p.status || ('active' as PropertyStatus),
    featured: !!p.featured,
    assignedAgent: p.assignedAgent || 'Aarav Kulkarni',
    ownerName: p.ownerName || '',
    ownerPhone: p.ownerPhone || '',
    ownerEmail: p.ownerEmail || '',
    ownerStatus: p.ownerStatus || 'Verified',
    interestType: p.interestType || 'Buy',
    propertyType: p.propertyType || 'Apartment',
    configuration: p.configuration || '',
    areaSqFt: String(p.areaSqFt || ''),
    price: String(p.price || ''),
    tokenAmount: String(p.tokenAmount || ''),
    floor: p.floor || '',
    facing: p.facing || '',
    possession: p.possession || '',
    reraId: p.reraId || '',
    description: p.description || '',
    amenities: [...(p.amenities || [])],
  };
}

function PropertiesContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: PropertyItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<PropertyItem | null>(null);

  const reload = useCallback(() => {
    setProperties(readProperties());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const locationOptions = useMemo(() => {
    const cities = [...new Set(properties.map((p) => p.city).filter(Boolean))].sort();
    return cities.map((c) => ({ value: c, label: c }));
  }, [properties]);

  const handleSave = (v: typeof BLANK_FORM, mode: 'add' | 'edit') => {
    const area = Number(v.areaSqFt) || 0;
    const price = Number(v.price) || 0;
    const pricePerSqFt = area > 0 ? Math.round(price / area) : 0;
    saveProperty(
      {
        name: v.name.trim(),
        project: v.project.trim() || v.name.trim(),
        city: v.city.trim(),
        location: v.location.trim(),
        status: v.status || 'active',
        featured: !!v.featured,
        assignedAgent: v.assignedAgent.trim() || 'Unassigned',
        ownerName: v.ownerName.trim() || '—',
        ownerPhone: v.ownerPhone.trim() || '—',
        ownerEmail: v.ownerEmail.trim() || '—',
        ownerStatus: v.ownerStatus || 'Verified',
        interestType: v.interestType || 'Buy',
        propertyType: v.propertyType || 'Apartment',
        configuration: v.configuration.trim(),
        areaSqFt: area,
        price,
        pricePerSqFt,
        tokenAmount: Number(v.tokenAmount) || 0,
        floor: v.floor.trim(),
        facing: v.facing.trim(),
        possession: v.possession.trim(),
        reraId: v.reraId.trim(),
        description: v.description.trim(),
        amenities: (v.amenities || []).map((x) => x.trim()).filter(Boolean),
      },
      { mode, id: wizard.record?.id }
    );
    reload();
    setWizard({ open: false, mode: 'add', record: null });
    showToast(mode === 'edit' ? 'Property updated.' : 'Property added.');
  };

  return (
    <>
      <SplitPage<PropertyItem>
        pageKey="properties"
        listTitle="All Properties"
        pluralLabel="Properties"
        addLabel="Add Property"
        searchPlaceholder="Search properties..."
        subtitle={(items) => `Properties • ${items.length} Total`}
        items={properties}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'active', label: 'Active', test: (i) => i.status === 'active' },
          { key: 'draft', label: 'Draft', test: (i) => i.status === 'draft' },
          { key: 'featured', label: 'Featured', test: (i) => i.featured },
        ]}
        filterAllLabel="All Cities"
        filterOptions={locationOptions}
        filterTest={(i, val) => i.city === val}
        searchText={(i) => `${i.id} ${i.name} ${i.project} ${i.location} ${i.city} ${i.propertyType} ${i.configuration} ${i.reraId}`}
        renderRow={(i) => ({
          tile: i.propertyType.slice(0, 2).toUpperCase(),
          name: i.name,
          pill: <Pill kind={i.status} label={i.status === 'active' ? 'Active' : 'Draft'} />,
          sub: `${i.location} · ${i.configuration} ${i.propertyType}`,
          meta: `${moneyShort(i.price)}   •   ${plural(i.inquiriesCount, 'lead')}`,
        })}
        renderDetail={(i) => {
          const allLeads = readLeads();
          const matchedLeads = allLeads.filter(
            (l) =>
              l.propertyType === i.propertyType ||
              (i.city && (l.preferredLocation.toLowerCase().includes(i.city.toLowerCase()) || l.city.toLowerCase() === i.city.toLowerCase()))
          );
          const visits = i.visits || [
            { id: 'v-def-1', leadName: 'Walk-in Prospect', advisor: i.assignedAgent || 'Aarav Kulkarni', dateTime: 'Tomorrow, 11:00 AM', status: 'Scheduled' as const, feedback: 'Awaiting site walkthrough.' },
          ];
          const documents = i.documents || [
            { id: 'd-def-1', name: `${i.project} Brochure`, category: 'Brochure' as const, status: 'Uploaded' as const, meta: 'PDF · 3.1 MB' },
            { id: 'd-def-2', name: 'RERA Registration Certificate', category: 'RERA Certificate' as const, status: (i.reraId ? 'Verified' : 'Pending') as 'Verified' | 'Pending', meta: i.reraId || 'Pending' },
            { id: 'd-def-3', name: 'Title Papers & Legal Opinion', category: 'Title Papers' as const, status: 'Verified' as const, meta: 'Clear Title' },
            { id: 'd-def-4', name: 'Municipal & Plan Approvals', category: 'Approvals' as const, status: 'Verified' as const, meta: 'Approved' },
          ];
          const media = i.media || [
            { id: 'm-def-1', label: `${i.name} — Exterior & Living`, kind: 'Photo' as const, meta: 'HD Gallery' },
            { id: 'm-def-2', label: `${i.configuration || i.propertyType} Floor Plan`, kind: 'Floor Plan' as const, meta: `${i.areaSqFt.toLocaleString('en-IN')} sq.ft` },
          ];
          return {
            head: {
              avatar: <Icon name="building" size={24} stroke={2} />,
              title: i.name,
              pill: <Pill kind={i.status} label={i.status === 'active' ? 'Active' : 'Draft'} />,
              subtitle: i.location || i.city,
              chips: [
                { icon: 'building', text: `${i.configuration} · ${i.areaSqFt.toLocaleString('en-IN')} sq.ft` },
                { icon: 'chart', text: moneyShort(i.price) },
                { icon: 'user', text: i.assignedAgent || 'Unassigned' },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'site-visits', label: `Site Visits (${visits.length})` },
              { key: 'documents', label: `Documents (${documents.length})` },
              { key: 'pricing', label: 'Units & Pricing' },
              { key: 'leads', label: `Matched Leads (${matchedLeads.length})` },
            ],
            body: (tab) => {
              if (tab === 'site-visits') {
                return (
                  <DetailCard icon="calendar" title="Scheduled & Completed Site Visits">
                    <div className="sp-group">
                      {visits.map((v) => (
                        <div key={v.id} className="sp-linkrow" style={{ alignItems: 'flex-start' }}>
                          <span className="sp-tile sp-tile-sm">
                            <Icon name={v.status === 'Completed' ? 'checkCircle' : 'calendar'} size={18} />
                          </span>
                          <div className="sp-linkrow-text" style={{ whiteSpace: 'normal' }}>
                            <b>{v.leadName}</b>
                            <small>
                              {v.dateTime} · Advisor: {v.advisor}
                            </small>
                            <small style={{ color: '#334155', marginTop: 4, whiteSpace: 'normal' }}>Feedback: {v.feedback}</small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={v.status === 'Completed' ? 'active' : 'scheduled'} label={v.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                );
              }
              if (tab === 'documents') {
                return (
                  <DetailCard icon="note" title="Brochure, RERA, Title Papers & Approvals">
                    <div className="sp-group">
                      {documents.map((doc) => (
                        <div key={doc.id} className="sp-linkrow">
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="note" size={18} />
                          </span>
                          <div className="sp-linkrow-text">
                            <b>{doc.name}</b>
                            <small>
                              {doc.category} · {doc.meta}
                            </small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={doc.status === 'Pending' ? 'warm' : 'active'} label={doc.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                );
              }
              if (tab === 'pricing') {
                return (
                  <>
                    <DetailCard icon="chart" title="Unit & Pricing Breakdown">
                      <DetailGrid
                        pairs={[
                          ['Asking Price', money(i.price)],
                          ['Rate / sq.ft', i.pricePerSqFt ? `${money(i.pricePerSqFt)} / sq.ft` : '—'],
                          ['Token / Booking', i.tokenAmount ? money(i.tokenAmount) : '—'],
                          ['Carpet / Plot Area', `${i.areaSqFt.toLocaleString('en-IN')} sq.ft`],
                          ['Configuration', i.configuration],
                          ['Possession', i.possession],
                        ]}
                      />
                    </DetailCard>
                    <DetailCard icon="layers" title="Media, Floor Plans & Tours">
                      <div className="sp-group">
                        {media.map((m) => (
                          <div key={m.id} className="sp-linkrow">
                            <span className="sp-tile sp-tile-sm">
                              <Icon name="building" size={18} />
                            </span>
                            <div className="sp-linkrow-text">
                              <b>{m.label}</b>
                              <small>{m.meta}</small>
                            </div>
                            <div className="sp-linkrow-right">
                              <Pill kind="scheduled" label={m.kind} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </DetailCard>
                  </>
                );
              }
              if (tab === 'leads') {
                return (
                  <DetailCard icon="users" title="Matching Buyer / Tenant Leads">
                    {matchedLeads.length ? (
                      <div className="sp-group">
                        {matchedLeads.map((l) => (
                          <div
                            key={l.id}
                            className="sp-linkrow"
                            style={{ cursor: 'pointer' }}
                            onClick={() => router.push(`/leads?selected=${encodeURIComponent(l.id)}`)}
                          >
                            <span className="sp-tile sp-tile-sm">{initials(l.name)}</span>
                            <div className="sp-linkrow-text">
                              <b>{l.name}</b>
                              <small>
                                {l.configuration} {l.propertyType} · {l.preferredLocation}
                              </small>
                            </div>
                            <div className="sp-linkrow-right">
                              <b>{l.status.toUpperCase()}</b>
                              <small>{l.assignedToName || 'Unassigned'}</small>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="sp-none">No matching leads yet.</p>
                    )}
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { icon: 'chart', label: 'Asking Price', value: moneyShort(i.price), tone: 'amber' },
                      { icon: 'building', label: 'Area', value: `${i.areaSqFt.toLocaleString('en-IN')} sf`, tone: 'blue' },
                      { icon: 'pin', label: 'Site Visits', value: String(visits.length), tone: 'green' },
                      { icon: 'users', label: 'Matched Leads', value: String(matchedLeads.length), tone: 'purple' },
                    ]}
                  />
                  <DetailCard
                    icon="building"
                    title="Property Overview"
                    right={
                      <button
                        type="button"
                        className="btn-edit-action"
                        title="Edit Property"
                        onClick={() => setWizard({ open: true, mode: 'edit', record: i })}
                      >
                        <Icon name="edit" size={14} />
                        Edit
                      </button>
                    }
                  >
                    <DetailGrid
                      pairs={[
                        ['Name', i.name],
                        ['Type', `${i.interestType} · ${i.propertyType}`],
                        ['Status', i.status === 'active' ? 'Active' : 'Draft'],
                        ['Price', moneyShort(i.price)],
                        ['Area', `${i.areaSqFt.toLocaleString('en-IN')} sq.ft`],
                        ['Location', i.location],
                        ['Assigned Agent', i.assignedAgent || 'Unassigned'],
                        ['RERA ID', i.reraId || '—'],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard
                    icon="user"
                    title="Owner Details"
                    right={<Pill kind={i.ownerStatus === 'Pending KYC' ? 'warm' : 'active'} label={i.ownerStatus || 'Verified'} />}
                  >
                    <DetailGrid
                      pairs={[
                        ['Owner Name', i.ownerName || '—'],
                        ['Contact Number', i.ownerPhone || '—'],
                        ['Email ID', i.ownerEmail || '—'],
                        ['Status', i.ownerStatus || 'Verified'],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.description} title="Description" />
                  <HighlightsCard items={i.amenities} title="Amenities & Highlights" />
                </>
              );
            },
            foot: {
              primary: { label: `Create Lead for ${i.project}`, icon: 'plus', onClick: () => router.push('/leads') },
              quick: [
                { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
                { label: 'Site Visit', icon: 'calendar', tone: 'call', onClick: () => router.push('/site-visits') },
                {
                  label: 'Share',
                  icon: 'whatsapp',
                  tone: 'msg',
                  onClick: () => {
                    const msg = encodeURIComponent(`*${i.name}*\nLocation: ${i.location}\nConfig: ${i.configuration} (${i.areaSqFt} sq.ft)\nPrice: ${moneyShort(i.price)}\nPossession: ${i.possession}`);
                    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener');
                  },
                },
                { label: 'More', icon: 'more', tone: 'more', onClick: () => {} },
              ],
            },
          };
        }}
        rowMenu={(i) => [
          { key: 'toggle-status', label: i.status === 'active' ? 'Move to Draft' : 'Mark Active', icon: 'checkCircle' },
          { key: 'toggle-featured', label: i.featured ? 'Remove Featured' : 'Mark Featured', icon: 'sparkles' },
          { key: 'edit', label: 'Edit Property', icon: 'edit' },
          { key: 'delete', label: 'Delete Property', icon: 'trash', danger: true },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'toggle-status') {
            const nextStatus = item.status === 'active' ? 'draft' : 'active';
            patchProperty(item.id, { status: nextStatus });
            reload();
            showToast(`Property marked ${nextStatus}.`);
            return;
          }
          if (key === 'toggle-featured') {
            patchProperty(item.id, { featured: !item.featured });
            reload();
            showToast(!item.featured ? 'Marked as Featured.' : 'Removed from Featured.');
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
        noun="property"
        requiredKey="name"
        required={['name', 'location']}
        steps={WIZARD_STEPS}
        initialValues={wizard.record ? toFormValues(wizard.record) : BLANK_FORM}
        preview={(v) => ({
          title: v.name.trim() || 'Untitled property',
          lines: [v.location, [v.configuration, v.propertyType].filter(Boolean).join(' · '), v.price ? moneyShort(Number(v.price)) : ''],
        })}
        onSave={handleSave}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'this property'}?`}
        text="This removes the property from your Real Estate inventory."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          removeProperty(deleteTarget.id);
          setDeleteTarget(null);
          reload();
          showToast('Property deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function PropertiesPage() {
  return (
    <Suspense fallback={null}>
      <PropertiesContent />
    </Suspense>
  );
}
