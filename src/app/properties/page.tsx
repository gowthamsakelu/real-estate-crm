'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { DropdownFilter } from '@/components/shared/DropdownFilter';
import { DetailCard, DetailGrid, DetailHeader, HighlightsCard, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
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

function getMatchedLeadsForProperty(i: PropertyItem) {
  const allLeads = readLeads();
  return allLeads.filter(
    (l) =>
      l.propertyType === i.propertyType ||
      (i.city && (l.preferredLocation.toLowerCase().includes(i.city.toLowerCase()) || l.city.toLowerCase() === i.city.toLowerCase()))
  );
}

function PropertiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast, globalSearch, setAddButton } = useShell();

  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'draft' | 'featured'>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('selected'));
  const [detailTab, setDetailTab] = useState<'overview' | 'site-visits' | 'documents' | 'pricing' | 'leads'>('overview');
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [menuState, setMenuState] = useState<{ item: PropertyItem; top: number; left: number } | null>(null);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: PropertyItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<PropertyItem | null>(null);

  const reload = useCallback(() => {
    setProperties(readProperties());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    setAddButton('Add Property', () => setWizard({ open: true, mode: 'add', record: null }));
    return () => setAddButton(null, null);
  }, [setAddButton]);

  useEffect(() => {
    const s = searchParams.get('selected');
    setSelectedId(s);
    setGalleryIdx(0);
    setDetailTab('overview');
  }, [searchParams]);

  useEffect(() => {
    if (!menuState) return;
    const close = () => setMenuState(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuState]);

  const locationOptions = useMemo(() => {
    const cities = [...new Set(properties.map((p) => p.city).filter(Boolean))].sort();
    return [{ value: '', label: 'All Cities' }, ...cities.map((c) => ({ value: c, label: c }))];
  }, [properties]);

  const filtered = useMemo(() => {
    const needle = (q || globalSearch).trim().toLowerCase();
    return properties.filter((i) => {
      if (statusTab === 'active' && i.status !== 'active') return false;
      if (statusTab === 'draft' && i.status !== 'draft') return false;
      if (statusTab === 'featured' && !i.featured) return false;
      if (cityFilter && i.city !== cityFilter) return false;
      if (typeFilter && i.propertyType !== typeFilter) return false;
      if (!needle) return true;
      return `${i.id} ${i.name} ${i.project} ${i.location} ${i.city} ${i.propertyType} ${i.configuration} ${i.reraId}`.toLowerCase().includes(needle);
    });
  }, [properties, q, globalSearch, statusTab, cityFilter, typeFilter]);

  const selectedProperty = useMemo(
    () => (selectedId ? properties.find((p) => p.id === selectedId) || null : null),
    [properties, selectedId]
  );

  const openProperty = (id: string) => {
    setSelectedId(id);
    setGalleryIdx(0);
    setDetailTab('overview');
    router.push(`/properties?selected=${encodeURIComponent(id)}`, { scroll: false });
  };

  const closeProperty = () => {
    setSelectedId(null);
    router.push('/properties', { scroll: false });
  };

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

  const renderMenu = () => {
    if (!menuState) return null;
    const item = menuState.item;
    const opts = [
      { key: 'toggle-status', label: item.status === 'active' ? 'Move to Draft' : 'Mark Active', icon: 'checkCircle' },
      { key: 'toggle-featured', label: item.featured ? 'Remove Featured' : 'Mark Featured', icon: 'sparkles' },
      { key: 'edit', label: 'Edit Property', icon: 'edit' },
      { key: 'delete', label: 'Delete Property', icon: 'trash', danger: true },
    ];
    return (
      <div
        className="row-menu-dropdown row-floating-menu open"
        style={{ position: 'fixed', top: menuState.top, left: menuState.left, zIndex: 1200 }}
        onClick={(e) => e.stopPropagation()}
      >
        {opts.map((opt) => (
          <button
            key={opt.key}
            type="button"
            className={`row-menu-item ${opt.danger ? 'danger' : ''}`}
            onClick={() => {
              setMenuState(null);
              if (opt.key === 'toggle-status') {
                const nextStatus = item.status === 'active' ? 'draft' : 'active';
                patchProperty(item.id, { status: nextStatus });
                reload();
                showToast(`Property marked ${nextStatus}.`);
              } else if (opt.key === 'toggle-featured') {
                patchProperty(item.id, { featured: !item.featured });
                reload();
                showToast(!item.featured ? 'Marked as Featured.' : 'Removed from Featured.');
              } else if (opt.key === 'edit') {
                setWizard({ open: true, mode: 'edit', record: item });
              } else if (opt.key === 'delete') {
                setDeleteTarget(item);
              }
            }}
          >
            <Icon name={opt.icon} size={14} />
            {opt.label}
          </button>
        ))}
      </div>
    );
  };

  const renderFullDetail = (i: PropertyItem) => {
    const matchedLeads = getMatchedLeadsForProperty(i);
    const visits = i.visits || [
      { id: 'v-def-1', leadName: 'Walk-in Prospect', advisor: i.assignedAgent || 'Aarav Kulkarni', dateTime: '28 Dec 2026, 11:00 AM', status: 'Scheduled' as const, feedback: 'Awaiting site walkthrough.' },
    ];
    const documents = i.documents || [
      { id: 'd-def-1', name: `${i.project} Brochure`, category: 'Brochure' as const, status: 'Uploaded' as const, meta: 'PDF · 3.1 MB' },
      { id: 'd-def-2', name: 'RERA Registration Certificate', category: 'RERA Certificate' as const, status: (i.reraId ? 'Verified' : 'Pending') as 'Verified' | 'Pending', meta: i.reraId || 'Pending' },
      { id: 'd-def-3', name: 'Title Papers & Legal Opinion', category: 'Title Papers' as const, status: 'Verified' as const, meta: 'Clear Title' },
      { id: 'd-def-4', name: 'Municipal & Plan Approvals', category: 'Approvals' as const, status: 'Verified' as const, meta: 'Approved' },
    ];
    const media = i.media?.length
      ? i.media
      : [
          { id: 'm-def-1', label: `${i.name} — Exterior & Living`, kind: 'Photo' as const, meta: 'Photo Placeholder · HD Gallery' },
          { id: 'm-def-2', label: `${i.configuration || i.propertyType} Floor Plan`, kind: 'Floor Plan' as const, meta: `${i.areaSqFt.toLocaleString('en-IN')} sq.ft` },
          { id: 'm-def-3', label: `${i.project} Amenities & Surroundings`, kind: 'Photo' as const, meta: 'Photo Placeholder' },
        ];
    const activeMedia = media[galleryIdx] || media[0];

    const tabs = [
      { key: 'overview' as const, label: 'Overview' },
      { key: 'site-visits' as const, label: `Site Visits (${visits.length})` },
      { key: 'documents' as const, label: `Documents (${documents.length})` },
      { key: 'pricing' as const, label: 'Units & Pricing' },
      { key: 'leads' as const, label: `Matched Leads (${matchedLeads.length})` },
    ];

    return (
      <div className="prop-full-shell list-fade">
        <div className="prop-back-bar">
          <button type="button" className="btn-secondary-desktop" onClick={closeProperty}>
            <Icon name="chevronRight" size={14} className="rotate-180" />
            ← Back to Properties
          </button>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn-secondary-desktop" onClick={() => setWizard({ open: true, mode: 'edit', record: i })}>
              <Icon name="edit" size={14} />
              Edit Property
            </button>
            <button type="button" className="btn-primary-desktop" onClick={() => router.push('/leads')}>
              <Icon name="plus" size={14} />
              Create Lead for {i.project}
            </button>
          </div>
        </div>

        <div className="prop-gallery-card">
          <DetailHeader
            avatar={<Icon name="building" size={24} stroke={2} />}
            title={i.name}
            pill={<Pill kind={i.status} label={i.status === 'active' ? 'Active' : 'Draft'} />}
            subtitle={i.location || i.city}
            chips={[
              { icon: 'building', text: `${i.configuration} · ${i.areaSqFt.toLocaleString('en-IN')} sq.ft` },
              { icon: 'chart', text: moneyShort(i.price) },
              { icon: 'user', text: i.assignedAgent || 'Unassigned' },
            ]}
          />

          <div className="prop-gallery-hero">
            <Icon name="building" size={44} stroke={1.6} />
            <span className="prop-card-media-label">
              {activeMedia.kind} Placeholder · {i.propertyType}
            </span>
            <span className="prop-gallery-caption">
              {activeMedia.label} ({activeMedia.meta})
            </span>
          </div>

          <div className="prop-gallery-thumbs">
            {media.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                className={`prop-gallery-thumb ${idx === galleryIdx ? 'is-active' : ''}`}
                onClick={() => setGalleryIdx(idx)}
              >
                <strong>{m.kind}</strong>
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          <StatRow
            cards={[
              { icon: 'chart', label: 'Asking Price', value: moneyShort(i.price), tone: 'amber' },
              { icon: 'building', label: 'Area', value: `${i.areaSqFt.toLocaleString('en-IN')} sq.ft`, tone: 'blue' },
              { icon: 'pin', label: 'Site Visits', value: String(visits.length), tone: 'green' },
              { icon: 'users', label: 'Matched Leads', value: String(matchedLeads.length), tone: 'purple' },
            ]}
          />
        </div>

        <div className="prop-full-tabs-card">
          <div className="sheet-tabs-nav desktop-tabs-nav sp-detail-tabs scroll-row" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={detailTab === t.key}
                className={`sheet-tab-btn ${detailTab === t.key ? 'active' : ''}`}
                onClick={() => setDetailTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div key={detailTab} className="sp-content list-fade" style={{ padding: 20 }}>
            {detailTab === 'overview' && (
              <>
                <DetailCard
                  icon="building"
                  title="Property Overview"
                  right={
                    <button type="button" className="btn-edit-action" title="Edit Property" onClick={() => setWizard({ open: true, mode: 'edit', record: i })}>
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
            )}

            {detailTab === 'site-visits' && (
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
            )}

            {detailTab === 'documents' && (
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
            )}

            {detailTab === 'pricing' && (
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
            )}

            {detailTab === 'leads' && (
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
                  <div className="state-box state-box-compact">
                    <div className="state-box-ico"><Icon name="users" size={18} /></div>
                    <h4>No matching leads yet</h4>
                    <p>Leads matching this property type or city will appear here.</p>
                  </div>
                )}
              </DetailCard>
            )}
          </div>
        </div>

        <div className="prop-full-footer">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary-desktop" onClick={() => router.push('/site-visits')}>
              <Icon name="calendar" size={14} />
              Schedule Site Visit
            </button>
            <button
              type="button"
              className="btn-secondary-desktop"
              onClick={() => {
                const msg = encodeURIComponent(`*${i.name}*\nLocation: ${i.location}\nConfig: ${i.configuration} (${i.areaSqFt} sq.ft)\nPrice: ${moneyShort(i.price)}\nPossession: ${i.possession}`);
                window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener');
              }}
            >
              <Icon name="whatsapp" size={14} />
              Share on WhatsApp
            </button>
          </div>
          <button
            type="button"
            className="btn-secondary-desktop"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              setMenuState({ item: i, top: Math.max(12, rect.top - 160), left: Math.max(12, rect.right - 180) });
            }}
          >
            <Icon name="more" size={14} />
            More Actions
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {selectedProperty ? (
        renderFullDetail(selectedProperty)
      ) : (
        <div className="prop-page-wrap">
          <div className="prop-filter-bar">
            <div className="prop-filter-top">
              <div className="compact-search-bar">
                <Icon name="search" size={15} />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search properties, projects, localities, RERA..."
                  aria-label="Search properties"
                />
              </div>
              <DropdownFilter options={locationOptions} value={cityFilter} onChange={setCityFilter} compact ariaLabel="Filter by city" />
              <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist">
                {(
                  [
                    { key: 'all', label: `All (${properties.length})` },
                    { key: 'active', label: `Active (${properties.filter((p) => p.status === 'active').length})` },
                    { key: 'draft', label: `Draft (${properties.filter((p) => p.status === 'draft').length})` },
                    { key: 'featured', label: `Featured (${properties.filter((p) => p.featured).length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={statusTab === t.key}
                    className={`compact-tab-btn ${statusTab === t.key ? 'active' : ''}`}
                    onClick={() => setStatusTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="compact-tabs-nav tabs-scroller scroll-row" role="group" aria-label="Property type filter">
              {['', 'Apartment', 'Villa', 'Plot', 'Commercial', 'Penthouse'].map((pt) => (
                <button
                  key={pt || 'all-types'}
                  type="button"
                  className={`compact-tab-btn ${typeFilter === pt ? 'active' : ''}`}
                  onClick={() => setTypeFilter(pt)}
                >
                  {pt || 'All Types'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="prop-grid">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="prop-card" style={{ padding: 14 }}>
                  <div className="skel" style={{ height: 150, marginBottom: 12 }} />
                  <div className="skel" style={{ height: 16, width: '70%', marginBottom: 8 }} />
                  <div className="skel" style={{ height: 13, width: '50%' }} />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="details-section-card">
              <div className="state-box">
                <div className="state-box-ico">
                  <Icon name="building" size={20} />
                </div>
                <h4>No properties match</h4>
                <p>Try clearing the search or switching city/type filters.</p>
              </div>
            </div>
          ) : (
            <div className="prop-grid list-fade">
              {filtered.map((item) => {
                const matchedCount = getMatchedLeadsForProperty(item).length;
                return (
                  <article
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    className="prop-card"
                    onClick={() => openProperty(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openProperty(item.id);
                      }
                    }}
                  >
                    <div className="prop-card-media">
                      <div className="prop-card-top-badges">
                        <Pill kind={item.status} label={item.status === 'active' ? 'Active' : 'Draft'} />
                        <button
                          type="button"
                          className="card-circle-action-btn btn-action-more"
                          style={{ background: '#FFFFFF' }}
                          aria-label={`More actions for ${item.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuState({ item, top: rect.bottom + 6, left: Math.max(12, rect.right - 180) });
                          }}
                        >
                          <Icon name="more" size={14} />
                        </button>
                      </div>
                      <Icon name="building" size={32} stroke={1.7} />
                      <span className="prop-card-media-label">{item.propertyType} Photo Placeholder</span>
                      <span className="prop-card-price-tag">{moneyShort(item.price)}</span>
                    </div>
                    <div className="prop-card-body">
                      <h3 className="prop-card-title">{item.name}</h3>
                      <p className="prop-card-loc">
                        <Icon name="pin" size={13} />
                        {item.location}
                      </p>
                      <div className="prop-card-specs">
                        <span>
                          {item.configuration} · {item.areaSqFt.toLocaleString('en-IN')} sq.ft
                        </span>
                        <span>{plural(matchedCount, 'lead')}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {renderMenu()}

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
          if (selectedId === deleteTarget.id) closeProperty();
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
