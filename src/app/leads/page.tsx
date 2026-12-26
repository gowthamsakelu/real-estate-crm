'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, HighlightsCard, LeadJourney, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { FollowUpModal } from '@/components/shared/FollowUpModal';
import { AssignSheet } from '@/components/shared/AssignSheet';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { AiEmailModal } from '@/components/shared/AiEmailModal';
import { Icon } from '@/lib/icons';
import {
  addLeadFollowUp,
  addLeadNote,
  budgetText,
  formatDisplayDate,
  initials,
  leadJourney,
  matchPropertiesForLead,
  moneyShort,
  patchLead,
  plural,
  projectsForLead,
  readLeads,
  removeLead,
  saveLead,
  STAGE_MAP,
  STAGES,
  type Lead,
  type LeadStage,
} from '@/lib/lead-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Contact',
    title: 'Contact & Lead Source',
    sub: 'Who is the prospect and how did they reach out?',
    fields: [
      { key: 'name', type: 'text', label: 'Full name', placeholder: 'e.g. Siddharth Kapoor', max: 120 },
      { key: 'phone', type: 'tel', label: 'Phone number', placeholder: '+91 98201 44512', max: 30, half: true },
      { key: 'email', type: 'email', label: 'Email', placeholder: 'name@example.com', max: 160, half: true },
      { key: 'city', type: 'text', label: 'Current city', placeholder: 'e.g. Mumbai', max: 80, half: true },
      {
        key: 'source',
        type: 'select',
        label: 'Lead source',
        options: ['99acres', 'MagicBricks', 'Housing.com', 'Website', 'Meta Ads', 'Google Ads', 'Referral', 'Walk-in', 'Channel Partner'],
        half: true,
      },
      { key: 'status', type: 'chips', label: 'Stage', options: STAGES.map((s) => ({ value: s.key, label: s.label })) },
    ],
  },
  {
    label: 'Property',
    title: 'Property Requirements',
    sub: 'What type of property and location are they looking for?',
    fields: [
      { key: 'interestType', type: 'chips', label: 'Looking to', options: ['Buy', 'Rent', 'Invest'] },
      { key: 'propertyType', type: 'chips', label: 'Property type', options: ['Apartment', 'Villa', 'Plot', 'Commercial', 'Penthouse'] },
      { key: 'configuration', type: 'text', label: 'Configuration / Size', placeholder: 'e.g. 3 BHK or 2,500 sq.ft', max: 60, half: true },
      { key: 'timeline', type: 'select', label: 'Possession / Timeline', options: ['Immediate', 'Within 1 month', '1 - 3 months', '3 - 6 months', '6+ months'], half: true },
      { key: 'preferredLocation', type: 'text', label: 'Preferred location / micro-market', placeholder: 'e.g. Bandra West, Mumbai', max: 160 },
    ],
  },
  {
    label: 'Budget & Notes',
    title: 'Budget & Preferences',
    sub: 'Expected budget range, must-haves, and call notes.',
    fields: [
      { key: 'budgetMin', type: 'number', label: 'Min budget (₹)', placeholder: 'e.g. 15000000', half: true, max: 12 },
      { key: 'budgetMax', type: 'number', label: 'Max budget (₹)', placeholder: 'e.g. 22000000', half: true, max: 12 },
      { key: 'notes', type: 'textarea', label: 'Requirement notes', placeholder: 'Specific tower preferences, floor, facing, financing needs...', rows: 4, max: 1500 },
      { key: 'mustHaves', type: 'list', label: 'Must-have amenities', placeholder: 'e.g. 2 Covered Parking', addLabel: 'Add preference' },
    ],
  },
];

const BLANK_FORM = {
  name: '',
  phone: '',
  email: '',
  city: '',
  source: 'Website',
  status: 'new' as LeadStage,
  interestType: 'Buy',
  propertyType: 'Apartment',
  configuration: '',
  timeline: '1 - 3 months',
  preferredLocation: '',
  budgetMin: '',
  budgetMax: '',
  notes: '',
  mustHaves: [] as string[],
};

function toFormValues(l: Lead) {
  return {
    name: l.name || '',
    phone: l.phone || '',
    email: l.email || '',
    city: l.city || '',
    source: l.source || 'Website',
    status: l.status || ('new' as LeadStage),
    interestType: l.interestType || 'Buy',
    propertyType: l.propertyType || 'Apartment',
    configuration: l.configuration || '',
    timeline: l.timeline || '1 - 3 months',
    preferredLocation: l.preferredLocation || '',
    budgetMin: l.budgetMin != null ? String(l.budgetMin) : '',
    budgetMax: l.budgetMax != null ? String(l.budgetMax) : '',
    notes: l.notes || '',
    mustHaves: [...(l.mustHaves || [])],
  };
}

function LeadsContent() {
  const { showToast } = useShell();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: Lead | null }>({ open: false, mode: 'add', record: null });
  const [followUpTarget, setFollowUpTarget] = useState<Lead | null>(null);
  const [assignTarget, setAssignTarget] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [aiEmailTarget, setAiEmailTarget] = useState<Lead | null>(null);
  const [openReasons, setOpenReasons] = useState<Record<string, boolean>>({});

  const reload = useCallback(() => {
    setLeads(readLeads());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleSaveWizard = (v: typeof BLANK_FORM, mode: 'add' | 'edit') => {
    const numOrNull = (val: string) => (val.trim() === '' || isNaN(Number(val)) ? null : Number(val));
    saveLead(
      {
        name: v.name.trim(),
        phone: v.phone.trim(),
        email: v.email.trim(),
        city: v.city.trim(),
        source: v.source || 'Website',
        status: v.status || 'new',
        interestType: v.interestType || 'Buy',
        propertyType: v.propertyType || 'Apartment',
        configuration: v.configuration.trim(),
        timeline: v.timeline || '',
        preferredLocation: v.preferredLocation.trim(),
        budgetMin: numOrNull(v.budgetMin),
        budgetMax: numOrNull(v.budgetMax),
        notes: v.notes.trim(),
        mustHaves: (v.mustHaves || []).map((x) => x.trim()).filter(Boolean),
      },
      { mode, id: wizard.record?.id }
    );
    reload();
    setWizard({ open: false, mode: 'add', record: null });
    showToast(mode === 'edit' ? 'Lead updated.' : 'Lead saved.');
  };

  const openWhatsApp = (lead: Lead) => {
    const digits = lead.phone.replace(/\D+/g, '');
    if (!digits) return;
    const text = encodeURIComponent(
      `Hi ${lead.name || 'there'}, following up on your ${lead.configuration || ''} ${lead.propertyType || 'property'} requirement in ${lead.preferredLocation || 'our portfolio'}.`
    );
    window.open(`https://wa.me/${digits}?text=${text}`, '_blank', 'noopener');
  };

  const setStage = (lead: Lead, status: LeadStage) => {
    patchLead(lead.id, { status });
    reload();
    showToast(`Stage updated to ${STAGE_MAP[status]?.label || status}.`);
  };

  return (
    <>
      <SplitPage<Lead>
        pageKey="leads"
        listTitle="All Leads"
        pluralLabel="Leads"
        addLabel="Add Lead"
        searchPlaceholder="Search name, phone, location, BHK..."
        subtitle={(items) => `${plural(items.length, 'lead')} · ${items.filter((i) => i.status === 'hot').length} hot`}
        items={leads}
        loading={loading}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        onCallRow={(lead) => {
          if (lead.phone) window.location.href = `tel:${lead.phone.replace(/\s+/g, '')}`;
        }}
        onWhatsAppRow={(lead) => openWhatsApp(lead)}
        onQuickNote={(lead, text) => {
          addLeadNote(lead, text);
          reload();
          showToast('Note saved.');
        }}
        tabs={[
          { key: 'new', label: 'New', test: (i) => i.status === 'new' },
          { key: 'all', label: 'All', test: () => true },
          { key: 'warm', label: 'Warm', test: (i) => i.status === 'warm' },
          { key: 'hot', label: 'Hot', test: (i) => i.status === 'hot' },
          { key: 'converted', label: 'Converted', test: (i) => i.status === 'converted' },
        ]}
        filterAllLabel="All Properties"
        filterOptions={[
          { value: 'type:Apartment', label: 'Apartment' },
          { value: 'type:Villa', label: 'Villa' },
          { value: 'type:Plot', label: 'Plot' },
          { value: 'type:Commercial', label: 'Commercial' },
          { value: 'intent:Buy', label: 'Buy' },
          { value: 'intent:Rent', label: 'Rent' },
          { value: 'intent:Invest', label: 'Invest' },
        ]}
        filterTest={(i, val) => (val.startsWith('type:') ? i.propertyType === val.slice(5) : i.interestType === val.slice(6))}
        searchText={(i) => `${i.id} ${i.name} ${i.phone} ${i.email} ${i.preferredLocation} ${i.propertyType} ${i.configuration} ${i.source} ${i.assignedToName}`}
        renderRow={(i) => {
          const st = STAGE_MAP[i.status] || STAGE_MAP.new;
          return {
            tile: initials(i.name),
            name: i.name || 'Unnamed lead',
            pill: <Pill kind={st.pill} label={st.label} />,
            sub: [i.interestType, i.configuration, i.propertyType, i.preferredLocation].filter(Boolean).join(' • '),
            meta: `${budgetText(i)} • ${i.assignedToName || 'Unassigned'}`,
          };
        }}
        renderDetail={(i) => {
          const st = STAGE_MAP[i.status] || STAGE_MAP.new;
          const journey = leadJourney(i);
          const matchedProps = matchPropertiesForLead(i);
          const matchedProjects = projectsForLead(i);
          return {
            head: {
              avatar: initials(i.name),
              title: i.name || 'Unnamed lead',
              pill: <Pill kind={st.pill} label={st.label} />,
              subtitle: `${i.interestType || 'Buy'} · ${[i.configuration, i.propertyType].filter(Boolean).join(' ') || 'Property'}`,
              chips: [
                { icon: 'pin', text: i.preferredLocation || i.city || 'Location TBD' },
                { icon: 'chart', text: budgetText(i) },
                { icon: 'user', text: i.assignedToName || 'Unassigned' },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'properties-match', label: `Properties Match (${matchedProps.length})` },
              { key: 'projects', label: `Projects (${matchedProjects.length})` },
              { key: 'journey', label: `Follow-up (${journey.length})` },
            ],
            body: (tab) => {
              if (tab === 'properties-match') {
                return matchedProps.length ? (
                  matchedProps.map((p) => (
                    <DetailCard
                      key={p.id}
                      icon="building"
                      title={p.title}
                      right={<Pill kind="active" label={`${p.matchScore}% Match`} />}
                    >
                      <DetailGrid
                        pairs={[
                          ['Project', p.project],
                          ['Location', p.location],
                          ['Price', moneyShort(p.price)],
                          ['Configuration', `${p.configuration} · ${p.area}`],
                          ['Possession', p.possession],
                          ['Type', `${p.interestType} · ${p.propertyType}`],
                        ]}
                      />
                      <div style={{ marginTop: 14 }}>
                        <div className={`bld-acc ${openReasons[p.id] ? 'is-open' : ''}`} style={{ borderRadius: 12 }}>
                          <button
                            type="button"
                            className="bld-acc-head"
                            style={{ padding: '10px 12px' }}
                            aria-expanded={!!openReasons[p.id]}
                            onClick={() => setOpenReasons((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                          >
                            <span className="bld-acc-n" style={{ width: 28, height: 28, fontSize: 12.5 }}>
                              {p.reasons.length}
                            </span>
                            <div className="bld-acc-text">
                              <b>Why it matches their requirements</b>
                              <small>{openReasons[p.id] ? 'Click to hide match breakdown' : 'Click to view matched criteria'}</small>
                            </div>
                            <Icon name="chevronDown" size={16} className="bld-acc-chev" />
                          </button>
                          <div className="bld-acc-collapse">
                            <div className="bld-acc-body">
                              <div className="bld-sec" style={{ padding: '10px 12px 12px' }}>
                                <ul className="ie-list">
                                  {p.reasons.map((r, idx) => (
                                    <li key={idx}>
                                      <span className="ie-ico check">
                                        <Icon name="check" size={12} stroke={3} />
                                      </span>
                                      <span>{r}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </DetailCard>
                  ))
                ) : (
                  <DetailCard icon="building" title="Properties Match">
                    <div className="state-box state-box-compact">
                      <div className="state-box-ico">
                        <Icon name="building" size={18} />
                      </div>
                      <h4>No exact property matches yet</h4>
                      <p>Update location or budget requirements to see matches.</p>
                    </div>
                  </DetailCard>
                );
              }
              if (tab === 'projects') {
                return matchedProjects.map((pj) => (
                  <DetailCard
                    key={pj.id}
                    icon="layers"
                    title={pj.name}
                    right={<Pill kind={pj.status === 'Ready to Move' ? 'active' : 'scheduled'} label={pj.status} />}
                  >
                    <DetailGrid
                      pairs={[
                        ['Developer', pj.developer],
                        ['Location', pj.location],
                        ['Configurations', pj.configurations],
                        ['Starting Price', moneyShort(pj.startingPrice)],
                        ['Possession', pj.possession],
                        ['RERA ID', pj.reraId],
                      ]}
                    />
                  </DetailCard>
                ));
              }
              if (tab === 'journey') {
                return (
                  <DetailCard icon="clock" title="Lead Flow & Follow-ups">
                    <LeadJourney steps={journey} />
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { icon: 'chart', label: 'Budget', value: budgetText(i), tone: 'amber' },
                      { icon: 'building', label: 'Property', value: i.propertyType || '—', tone: 'blue' },
                      { icon: 'clock', label: 'Follow-ups', value: String(journey.length), tone: 'green' },
                      { icon: 'pin', label: 'Source', value: i.source || '—', tone: 'purple' },
                    ]}
                  />
                  <DetailCard
                    icon="user"
                    title="Contact & Lead Info"
                    right={
                      <button
                        type="button"
                        className="btn-edit-action"
                        title="Edit Lead Details"
                        onClick={() => setWizard({ open: true, mode: 'edit', record: i })}
                      >
                        <Icon name="edit" size={14} />
                        Edit
                      </button>
                    }
                  >
                    <DetailGrid
                      pairs={[
                        ['Lead ID', i.id],
                        ['Phone', i.phone],
                        ['Email', i.email],
                        ['City', i.city],
                        ['Lead Source', i.source],
                        ['Assigned Advisor', i.assignedToName || 'Unassigned'],
                        ['Created On', formatDisplayDate(i.createdAt)],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard icon="building" title="Property Requirements">
                    <DetailGrid
                      pairs={[
                        ['Looking to', i.interestType],
                        ['Property Type', i.propertyType],
                        ['Configuration', i.configuration],
                        ['Preferred Location', i.preferredLocation],
                        ['Budget Range', budgetText(i)],
                        ['Timeline', i.timeline],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.notes} title="Requirement Notes" />
                  <HighlightsCard items={i.mustHaves} title="Must-Have Preferences" />
                </>
              );
            },
            foot: {
              primary: { label: 'Schedule Follow-up', icon: 'calendar', onClick: () => setFollowUpTarget(i) },
              quick: [
                {
                  label: 'Call',
                  icon: 'phone',
                  tone: 'call',
                  disabled: !i.phone,
                  onClick: () => {
                    if (i.phone) window.location.href = `tel:${i.phone.replace(/\s+/g, '')}`;
                  },
                },
                { label: 'Message', icon: 'message', tone: 'msg', disabled: !i.phone, onClick: () => openWhatsApp(i) },
                { label: 'Forward', icon: 'send', tone: 'fwd', onClick: () => setAssignTarget(i) },
                { label: 'More', icon: 'more', tone: 'more', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
              ],
            },
          };
        }}
        rowMenu={(i) =>
          [
            { key: 'ai_email', label: 'AI Email', icon: 'sparkles' },
            { key: 'hot', label: 'Mark as Hot', icon: 'sparkles' },
            { key: 'site_visit', label: 'Schedule Site Visit', icon: 'calendar' },
            { key: 'converted', label: 'Mark Converted', icon: 'checkCircle' },
            { key: 'assign', label: 'Assign Advisor', icon: 'assign' },
            { key: 'edit', label: 'Edit Lead', icon: 'edit' },
            { key: 'delete', label: 'Delete Lead', icon: 'trash', danger: true },
          ].filter((m) => m.key !== i.status)
        }
        onRowMenu={(key, lead) => {
          if (key === 'ai_email') return setAiEmailTarget(lead);
          if (key === 'hot' || key === 'site_visit' || key === 'converted') return setStage(lead, key);
          if (key === 'assign') return setAssignTarget(lead);
          if (key === 'edit') return setWizard({ open: true, mode: 'edit', record: lead });
          if (key === 'delete') return setDeleteTarget(lead);
        }}
      />

      <WizardModal
        key={`${wizard.mode}-${wizard.record?.id || 'new'}-${wizard.open}`}
        open={wizard.open}
        mode={wizard.mode}
        noun="lead"
        requiredKey="name"
        required={['name', 'phone']}
        steps={WIZARD_STEPS}
        initialValues={wizard.record ? toFormValues(wizard.record) : BLANK_FORM}
        preview={(v) => ({
          title: v.name.trim() || 'Unnamed lead',
          lines: [
            [v.interestType, v.configuration, v.propertyType].filter(Boolean).join(' · '),
            v.preferredLocation,
            STAGE_MAP[v.status]?.label || 'New',
          ],
        })}
        onSave={handleSaveWizard}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <FollowUpModal
        key={followUpTarget?.id || 'fu-closed'}
        open={!!followUpTarget}
        subjectName={followUpTarget?.name || 'Unnamed lead'}
        subjectSub={followUpTarget ? [followUpTarget.configuration, followUpTarget.propertyType, followUpTarget.preferredLocation].filter(Boolean).join(' · ') || 'Property Inquiry' : ''}
        onSubmit={(entry) => {
          if (!followUpTarget) return;
          addLeadFollowUp(followUpTarget, entry);
          reload();
          showToast('Follow-up saved.');
        }}
        onClose={() => setFollowUpTarget(null)}
      />

      <AssignSheet
        key={assignTarget?.id || 'asg-closed'}
        open={!!assignTarget}
        itemId={assignTarget?.id || ''}
        itemName={assignTarget?.name || 'Unnamed lead'}
        badge={assignTarget ? STAGE_MAP[assignTarget.status]?.label : undefined}
        onAssign={(person) => {
          if (!assignTarget) return;
          patchLead(assignTarget.id, { assignedToId: person.id, assignedToName: person.name });
          reload();
          showToast(`Assigned to ${person.name}.`);
        }}
        onClose={() => setAssignTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'this lead'}?`}
        text="This removes the lead from your Real Estate CRM."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          removeLead(deleteTarget.id);
          setDeleteTarget(null);
          reload();
          showToast('Lead deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <AiEmailModal
        open={!!aiEmailTarget}
        lead={aiEmailTarget}
        onClose={() => setAiEmailTarget(null)}
        onSent={({ toEmail, subject }) => {
          if (aiEmailTarget) {
            addLeadNote(aiEmailTarget, `AI Email sent to ${toEmail}: "${subject}"`);
            reload();
          }
          setAiEmailTarget(null);
          showToast(`Email sent to ${toEmail}.`);
        }}
      />
    </>
  );
}

export default function LeadsPage() {
  return (
    <Suspense fallback={null}>
      <LeadsContent />
    </Suspense>
  );
}
