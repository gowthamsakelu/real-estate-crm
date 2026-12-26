'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { DropdownFilter } from '@/components/shared/DropdownFilter';
import {
  DetailCard,
  DetailGrid,
  DetailHeader,
  EditButton,
  EmptyState,
  HighlightsCard,
  OverviewCard,
  Pill,
  PillGroup,
  RecordList,
  StatRow,
  type RecordRow,
} from '@/components/shared/PageUi';
import { RowMenu, type RowMenuOption, type RowMenuTarget } from '@/components/shared/RowMenu';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { openWhatsApp } from '@/lib/contact';
import { shortDateTime } from '@/lib/format';
import { Icon } from '@/lib/icons';
import { initials, money, moneyShort, plural, readLeads, STAGE_MAP } from '@/lib/lead-store';
import {
  patchProperty,
  readProperties,
  removeProperty,
  saveProperty,
  type PropertyDocument,
  type PropertyItem,
  type PropertyStatus,
} from '@/lib/property-store';
import { readVisits, VISIT_STATUS_PILL } from '@/lib/site-visit-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Basics',
    title: 'Property Basics',
    sub: 'Title, project, micro-market, and listing status.',
    fields: [
      { key: 'name', type: 'text', label: 'Property title', placeholder: 'e.g. Bayview Residences, 14th Floor', max: 120 },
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

const PROPERTY_TYPES = ['Apartment', 'Villa', 'Plot', 'Commercial', 'Penthouse'];
const LISTED_FOR: Record<PropertyItem['interestType'], string> = { Buy: 'For sale', Rent: 'For rent', Invest: 'Investment' };
const MEDIA_ICON: Record<string, string> = { Photo: 'image', 'Floor Plan': 'layers', 'Video Tour': 'play' };

/** "3 BHK Apartment". Plots and offices store their area as the configuration, so only the type is shown for them. */
const typeText = (i: PropertyItem) => (/\d\s*sq\.?\s*ft/i.test(i.configuration) ? i.propertyType : [i.configuration, i.propertyType].filter(Boolean).join(' '));
const areaText = (i: PropertyItem) => (i.areaSqFt ? `${i.areaSqFt.toLocaleString('en-IN')} sq.ft` : '—');

function getMatchedLeadsForProperty(i: PropertyItem) {
  const allLeads = readLeads();
  return allLeads.filter(
    (l) =>
      l.propertyType === i.propertyType ||
      (i.city && (l.preferredLocation.toLowerCase().includes(i.city.toLowerCase()) || l.city.toLowerCase() === i.city.toLowerCase()))
  );
}

/** Visits booked on the Site Visits page for this project, then older ones that only exist on the property itself. */
function visitRows(i: PropertyItem): RecordRow[] {
  const project = i.project.trim().toLowerCase();
  const booked = readVisits().filter((v) => project && v.projectOrUnit.toLowerCase().includes(project));
  const names = new Set(booked.map((v) => v.buyerName));
  return [
    ...booked.map((v) => ({
      id: v.id,
      letters: initials(v.buyerName),
      title: v.buyerName,
      sub: `${shortDateTime(v.visitDate, v.visitTime)}, with ${v.assignedAgent}`,
      note: v.agentRemarks,
      href: `/site-visits?selected=${encodeURIComponent(v.id)}`,
      right: <Pill kind={VISIT_STATUS_PILL[v.status]} label={v.status} />,
    })),
    ...(i.visits || [])
      .filter((v) => !names.has(v.leadName))
      .map((v) => ({
        id: v.id,
        letters: initials(v.leadName),
        title: v.leadName,
        sub: `${v.dateTime}, with ${v.advisor}`,
        note: v.feedback,
        right: <Pill kind={v.status === 'Completed' ? 'converted' : 'scheduled'} label={v.status} />,
      })),
  ];
}

const DOCUMENT_CHECKLIST: PropertyDocument['category'][] = ['Brochure', 'RERA Certificate', 'Title Papers', 'Approvals'];

/** A property without documents shows what is still to be collected, not files that do not exist. */
function documentRows(i: PropertyItem): RecordRow[] {
  const docs: PropertyDocument[] = i.documents?.length
    ? i.documents
    : DOCUMENT_CHECKLIST.map((category) => ({ id: category, name: category, category, status: 'Pending', meta: 'No file attached' }));
  return docs.map((d) => ({
    id: d.id,
    icon: 'note',
    title: d.name,
    sub: d.name === d.category ? d.meta : `${d.category}, ${d.meta}`,
    right: <Pill kind={d.status === 'Pending' ? 'warm' : 'active'} label={d.status} />,
  }));
}

const menuOptions = (item: PropertyItem): RowMenuOption[] => [
  { key: 'toggle-status', label: item.status === 'active' ? 'Move to Draft' : 'Mark Active', icon: item.status === 'active' ? 'note' : 'checkCircle' },
  { key: 'toggle-featured', label: item.featured ? 'Remove from Featured' : 'Mark as Featured', icon: 'star' },
  { key: 'edit', label: 'Edit Property', icon: 'edit' },
  { key: 'delete', label: 'Delete Property', icon: 'trash', danger: true },
];

type DetailTab = 'overview' | 'site-visits' | 'documents' | 'pricing' | 'leads';

function PropertyDetail({
  item: i,
  onBack,
  onEdit,
  onMenu,
}: {
  item: PropertyItem;
  onBack: () => void;
  onEdit: () => void;
  onMenu: (anchor: HTMLElement) => void;
}) {
  const router = useRouter();
  const phone = useShell().layout === 'mobile';
  const [tab, setTab] = useState<DetailTab>('overview');
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  const matchedLeads = getMatchedLeadsForProperty(i);
  const visits = visitRows(i);
  const documents = documentRows(i);
  const media = i.media || [];

  const createLead = () => {
    const params = new URLSearchParams({
      add: i.project || i.name,
      interestType: i.interestType,
      propertyType: i.propertyType,
      configuration: i.configuration,
      preferredLocation: i.location,
    });
    router.push(`/leads?${params}`);
  };

  const tabs: { key: DetailTab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'site-visits', label: `Site Visits (${visits.length})` },
    { key: 'documents', label: `Documents (${documents.length})` },
    { key: 'pricing', label: 'Pricing & Media' },
    { key: 'leads', label: `Matching Leads (${matchedLeads.length})` },
  ];

  return (
    <div ref={topRef} className="prop-full-shell">
      <button type="button" className="btn-secondary-desktop prop-back" onClick={onBack}>
        <Icon name="chevronLeft" size={16} />
        All properties
      </button>

      <div className="prop-head">
        <DetailHeader
          avatar={<Icon name="building" size={24} />}
          // On phones the page title is in the top bar.
          heading={phone ? 'h2' : 'h1'}
          title={i.name}
          pill={
            <PillGroup>
              <Pill kind={i.status} label={i.status === 'active' ? 'Active' : 'Draft'} />
              {i.featured && <Pill kind="scheduled" label="Featured" />}
            </PillGroup>
          }
          subtitle={i.location || i.city}
        />
        <div className="prop-head-actions">
          <button type="button" className="btn-primary-desktop" onClick={createLead}>
            <Icon name="plus" size={16} />
            Create Lead
          </button>
          <button
            type="button"
            className="btn-secondary-desktop"
            onClick={() => router.push(`/site-visits?schedule=${encodeURIComponent(i.project || i.name)}&location=${encodeURIComponent(i.location)}`)}
          >
            <Icon name="calendar" size={16} />
            Schedule Visit
          </button>
          <button
            type="button"
            className="btn-secondary-desktop"
            onClick={() =>
              openWhatsApp('', `*${i.name}*\nLocation: ${i.location}\nConfig: ${i.configuration} (${areaText(i)})\nPrice: ${moneyShort(i.price)}\nPossession: ${i.possession}`)
            }
          >
            <Icon name="whatsapp" size={16} />
            Share
          </button>
          <button type="button" className="btn-secondary-desktop btn-icon-only" aria-label={`More actions for ${i.name}`} aria-haspopup="menu" onClick={(e) => onMenu(e.currentTarget)}>
            <Icon name="more" size={16} />
          </button>
        </div>
      </div>

      <StatRow
        cards={[
          { label: i.interestType === 'Rent' ? 'Rent' : 'Asking price', value: moneyShort(i.price) },
          { label: 'Type', value: typeText(i) },
          { label: 'Area', value: areaText(i) },
          { label: 'Possession', value: i.possession || '—' },
        ]}
      />

      <div className="sheet-tabs-nav desktop-tabs-nav prop-tabs scroll-row" role="tablist" aria-label="Property sections">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`sheet-tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div key={tab} className={`prop-detail-body list-fade ${tab === 'overview' || tab === 'pricing' ? 'prop-detail-cols' : ''}`}>
        {tab === 'overview' && (
          <>
            <div className="prop-detail-col">
              <DetailCard icon="building" title="Property" right={<EditButton what="property" onClick={onEdit} />}>
                <DetailGrid
                  pairs={[
                    ['Property ID', i.id],
                    ['Project', i.project],
                    ['Type', i.propertyType],
                    ['Listed', LISTED_FOR[i.interestType]],
                    ['Floor / Unit', i.floor],
                    ['Facing', i.facing],
                    ['RERA ID', i.reraId || 'Not added'],
                    ['Assigned Agent', i.assignedAgent || 'Unassigned'],
                  ]}
                />
              </DetailCard>
              <OverviewCard text={i.description} title="Description" />
            </div>
            <div className="prop-detail-col">
              <DetailCard icon="user" title="Owner" right={i.ownerStatus && <Pill kind={i.ownerStatus === 'Pending KYC' ? 'warm' : 'active'} label={i.ownerStatus} />}>
                <DetailGrid
                  pairs={[
                    ['Name', i.ownerName || '—'],
                    ['Phone', i.ownerPhone || '—'],
                    ['Email', i.ownerEmail || '—'],
                  ]}
                />
              </DetailCard>
              <HighlightsCard items={i.amenities} title="Amenities" />
            </div>
          </>
        )}

        {tab === 'site-visits' && (
          <DetailCard icon="calendar" title="Site visits">
            <RecordList rows={visits} empty="No site visits for this project yet." />
          </DetailCard>
        )}

        {tab === 'documents' && (
          <DetailCard icon="note" title="Documents">
            <RecordList rows={documents} empty="No documents yet." />
          </DetailCard>
        )}

        {tab === 'pricing' && (
          <>
            <DetailCard icon="rupee" title="Pricing" right={<EditButton what="pricing" onClick={onEdit} />}>
              <DetailGrid
                pairs={[
                  [i.interestType === 'Rent' ? 'Rent' : 'Asking Price', money(i.price)],
                  ['Rate per sq.ft', i.pricePerSqFt ? money(i.pricePerSqFt) : '—'],
                  ['Token / Booking', i.tokenAmount ? money(i.tokenAmount) : '—'],
                  ['Carpet / Plot Area', areaText(i)],
                ]}
              />
            </DetailCard>
            <DetailCard icon="image" title="Photos, plans and tours">
              <RecordList
                empty="No photos or floor plans added yet."
                rows={media.map((m) => ({ id: m.id, icon: MEDIA_ICON[m.kind] || 'image', title: m.label, sub: `${m.kind}, ${m.meta}` }))}
              />
            </DetailCard>
          </>
        )}

        {tab === 'leads' && (
          <DetailCard icon="users" title="Leads looking for this type or city">
            <RecordList
              empty="No open requirement matches this property type or city yet."
              rows={matchedLeads.map((l) => ({
                id: l.id,
                letters: initials(l.name),
                title: l.name,
                sub: [[l.configuration, l.propertyType].filter(Boolean).join(' '), l.preferredLocation].filter(Boolean).join(', '),
                note: l.assignedToName ? `With ${l.assignedToName}` : 'Unassigned',
                href: `/leads?selected=${encodeURIComponent(l.id)}`,
                right: <Pill kind={STAGE_MAP[l.status]?.pill || 'new'} label={STAGE_MAP[l.status]?.label || l.status} />,
              }))}
            />
          </DetailCard>
        )}
      </div>
    </div>
  );
}

function PropertyCard({ item: i, onOpen, onMenu }: { item: PropertyItem; onOpen: () => void; onMenu: (anchor: HTMLElement) => void }) {
  return (
    <article className="prop-card">
      <div className="prop-card-head">
        <h2 className="prop-card-title">
          <button type="button" className="row-open" onClick={onOpen}>
            {i.name}
          </button>
        </h2>
        <button type="button" className="card-circle-action-btn btn-action-more" aria-label={`More actions for ${i.name}`} aria-haspopup="menu" onClick={(e) => onMenu(e.currentTarget)}>
          <Icon name="more" size={15} />
        </button>
      </div>
      <p className="prop-card-loc">{i.location || i.city || 'No location yet'}</p>
      <p className="prop-card-price">
        <b>{moneyShort(i.price)}</b>
        <span>{LISTED_FOR[i.interestType]}</span>
      </p>
      <dl className="prop-card-specs">
        <div>
          <dt>Type</dt>
          <dd>{typeText(i)}</dd>
        </div>
        <div>
          <dt>Area</dt>
          <dd>{areaText(i)}</dd>
        </div>
        <div>
          <dt>Matches</dt>
          <dd>{plural(getMatchedLeadsForProperty(i).length, 'lead')}</dd>
        </div>
      </dl>
      <div className="prop-card-foot">
        <PillGroup>
          <Pill kind={i.status} label={i.status === 'active' ? 'Active' : 'Draft'} />
          {i.featured && <Pill kind="scheduled" label="Featured" />}
        </PillGroup>
        <span>{i.assignedAgent || 'Unassigned'}</span>
      </div>
    </article>
  );
}

const STATUS_TABS: { key: string; label: string; test: (p: PropertyItem) => boolean }[] = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'active', label: 'Active', test: (p) => p.status === 'active' },
  { key: 'draft', label: 'Draft', test: (p) => p.status === 'draft' },
  { key: 'featured', label: 'Featured', test: (p) => p.featured },
];

function PropertiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { layout, showToast, setAddButton, setHeaderLine } = useShell();
  const phone = layout === 'mobile';

  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [cityFilter, setCityFilter] = useState('');
  const [menu, setMenu] = useState<RowMenuTarget<PropertyItem> | null>(null);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: PropertyItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<PropertyItem | null>(null);

  // The open property and the filters other pages link with live in the address, so Back and shared links work.
  const selectedId = searchParams.get('selected');
  const projectFilter = searchParams.get('project') || '';
  const typeFilter = searchParams.get('type') || '';

  const hrefWith = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(changes).forEach(([key, value]) => (value ? params.set(key, value) : params.delete(key)));
    const query = params.toString();
    return query ? `/properties?${query}` : '/properties';
  };
  const openProperty = (id: string) => router.push(hrefWith({ selected: id }), { scroll: false });
  const closeProperty = () => router.push(hrefWith({ selected: '' }), { scroll: false });
  const setFilter = (changes: Record<string, string>) => router.replace(hrefWith(changes), { scroll: false });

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

  const headerLine = loading ? '' : `${plural(properties.length, 'property', 'properties')}, ${properties.filter((p) => p.status === 'active').length} active`;
  useEffect(() => {
    setHeaderLine(headerLine);
    return () => setHeaderLine('');
  }, [headerLine, setHeaderLine]);

  const cityOptions = useMemo(() => {
    const cities = [...new Set(properties.map((p) => p.city).filter(Boolean))].sort();
    return [{ value: '', label: 'All cities' }, ...cities.map((c) => ({ value: c, label: c }))];
  }, [properties]);

  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return properties.filter((i) => {
      if (projectFilter && i.project !== projectFilter) return false;
      if (cityFilter && i.city !== cityFilter) return false;
      if (typeFilter && i.propertyType !== typeFilter) return false;
      return !needle || `${i.id} ${i.name} ${i.project} ${i.location} ${i.city} ${i.propertyType} ${i.configuration} ${i.reraId}`.toLowerCase().includes(needle);
    });
  }, [properties, q, projectFilter, cityFilter, typeFilter]);

  const visible = searched.filter(STATUS_TABS.find((t) => t.key === statusTab)!.test);
  const selected = selectedId ? properties.find((p) => p.id === selectedId) || null : null;

  const clearFilters = () => {
    setQ('');
    setCityFilter('');
    setStatusTab('all');
    setFilter({ project: '', type: '' });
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

  const onMenuSelect = (key: string, item: PropertyItem) => {
    if (key === 'toggle-status') {
      const status = item.status === 'active' ? 'draft' : 'active';
      patchProperty(item.id, { status });
      reload();
      showToast(status === 'active' ? 'Property is active.' : 'Property moved to draft.');
    } else if (key === 'toggle-featured') {
      patchProperty(item.id, { featured: !item.featured });
      reload();
      showToast(item.featured ? 'Removed from Featured.' : 'Marked as Featured.');
    } else if (key === 'edit') {
      setWizard({ open: true, mode: 'edit', record: item });
    } else if (key === 'delete') {
      setDeleteTarget(item);
    }
  };

  const openMenu = (item: PropertyItem) => (anchor: HTMLElement) => setMenu((cur) => (cur?.anchor === anchor ? null : { item, anchor }));

  const renderList = () => {
    if (loading) {
      return (
        <div className="prop-grid" aria-busy="true" aria-label="Loading properties">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="prop-card">
              <div className="skel" style={{ height: 18, width: '70%' }} />
              <div className="skel" style={{ height: 13, width: '45%' }} />
              <div className="skel" style={{ height: 96 }} />
            </div>
          ))}
        </div>
      );
    }
    if (!properties.length) {
      return (
        <EmptyState
          icon="building"
          title="No properties yet"
          text="Properties you add will be listed here."
          action={{ label: 'Add Property', onClick: () => setWizard({ open: true, mode: 'add', record: null }) }}
        />
      );
    }
    if (!visible.length) {
      return (
        <EmptyState
          icon="search"
          title="No properties here"
          text={projectFilter && !searched.length ? `${projectFilter} has no properties that match.` : 'Nothing matches this search and these filters.'}
          action={{ label: 'Clear search and filters', onClick: clearFilters }}
        />
      );
    }
    return (
      <div className="prop-grid list-fade">
        {visible.map((item) => (
          <PropertyCard key={item.id} item={item} onOpen={() => openProperty(item.id)} onMenu={openMenu(item)} />
        ))}
      </div>
    );
  };

  return (
    <>
      {selected ? (
        <PropertyDetail
          key={selected.id}
          item={selected}
          onBack={closeProperty}
          onEdit={() => setWizard({ open: true, mode: 'edit', record: selected })}
          onMenu={openMenu(selected)}
        />
      ) : (
        <div className="prop-page-wrap">
          {!phone && <h1 className="dash-welcome-title">Properties</h1>}
          <div className="prop-filter-bar">
            <div className="compact-search-bar">
              <Icon name="search" size={15} />
              <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, project, locality, RERA..." aria-label="Search properties" />
              {q && (
                <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQ('')}>
                  <Icon name="close" size={13} stroke={2.5} />
                </button>
              )}
            </div>
            <DropdownFilter options={cityOptions} value={cityFilter} onChange={setCityFilter} compact ariaLabel="Filter by city" />
            <DropdownFilter
              options={[{ value: '', label: 'All types' }, ...PROPERTY_TYPES.map((t) => ({ value: t, label: t }))]}
              value={typeFilter}
              onChange={(type) => setFilter({ type })}
              compact
              ariaLabel="Filter by property type"
            />
            <div className="compact-tabs-nav tabs-scroller scroll-row" role="tablist" aria-label="Properties by status">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={statusTab === t.key}
                  className={`compact-tab-btn ${statusTab === t.key ? 'active' : ''}`}
                  onClick={() => setStatusTab(t.key)}
                >
                  {t.label} <span className="tab-count">{searched.filter(t.test).length}</span>
                </button>
              ))}
            </div>
          </div>
          {projectFilter && (
            <button type="button" className="filter-chip" aria-label={`Stop filtering by ${projectFilter}`} onClick={() => setFilter({ project: '' })}>
              Project: {projectFilter}
              <Icon name="close" size={13} stroke={2.5} />
            </button>
          )}
          {renderList()}
        </div>
      )}

      {menu && <RowMenu anchor={menu.anchor} options={menuOptions(menu.item)} onClose={() => setMenu(null)} onSelect={(key) => onMenuSelect(key, menu.item)} />}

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
          lines: [v.location, [v.configuration, v.propertyType].filter(Boolean).join(' '), v.price ? moneyShort(Number(v.price)) : ''],
        })}
        onSave={handleSave}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'this property'}?`}
        text="This removes the property from your inventory. It cannot be undone."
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
