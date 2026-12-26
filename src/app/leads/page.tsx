'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { CheckList, DetailCard, DetailGrid, EditButton, EmptyState, HighlightsCard, LeadJourney, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { FollowUpModal } from '@/components/shared/FollowUpModal';
import { AssignSheet } from '@/components/shared/AssignSheet';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { AiEmailModal } from '@/components/shared/AiEmailModal';
import { callPhone, openWhatsApp } from '@/lib/contact';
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useShell();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: Lead | null; preset?: Partial<typeof BLANK_FORM> }>({ open: false, mode: 'add', record: null });
  const [followUpTarget, setFollowUpTarget] = useState<Lead | null>(null);
  const [assignTarget, setAssignTarget] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [aiEmailTarget, setAiEmailTarget] = useState<Lead | null>(null);

  const reload = useCallback(() => {
    setLeads(readLeads());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // "Create Lead" on a property opens this form with that property's requirements filled in.
  useEffect(() => {
    const interestedIn = searchParams.get('add');
    if (!interestedIn) return;
    const preset: Partial<typeof BLANK_FORM> = { notes: `Interested in ${interestedIn}.` };
    (['interestType', 'propertyType', 'configuration', 'preferredLocation'] as const).forEach((key) => {
      const value = searchParams.get(key);
      if (value) preset[key] = value;
    });
    setWizard({ open: true, mode: 'add', record: null, preset });
    router.replace('/leads', { scroll: false });
  }, [searchParams, router]);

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

  const messageLead = (lead: Lead) =>
    openWhatsApp(
      lead.phone,
      `Hi ${lead.name || 'there'}, following up on your ${[lead.configuration, lead.propertyType || 'property'].filter(Boolean).join(' ')} requirement in ${lead.preferredLocation || 'our portfolio'}.`
    );

  const setStage = (lead: Lead, status: LeadStage) => {
    patchLead(lead.id, { status });
    reload();
    showToast(`Stage updated to ${STAGE_MAP[status]?.label || status}.`);
  };

  return (
    <>
      <SplitPage<Lead>
        pageKey="leads"
        listTitle="Leads"
        pluralLabel="Leads"
        singularLabel="Lead"
        addLabel="Add Lead"
        searchPlaceholder="Search name, phone, location, BHK..."
        subtitle={(items) => `${plural(items.length, 'lead')}, ${items.filter((i) => i.status === 'hot').length} hot`}
        items={leads}
        loading={loading}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        onCallRow={(lead) => callPhone(lead.phone)}
        onWhatsAppRow={messageLead}
        onQuickNote={(lead, text) => {
          addLeadNote(lead, text);
          reload();
          showToast('Note saved.');
        }}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'new', label: 'New', test: (i) => i.status === 'new' },
          { key: 'contacted', label: 'Contacted', test: (i) => i.status === 'contacted' },
          { key: 'site_visit', label: 'Site Visit', test: (i) => i.status === 'site_visit' },
          { key: 'warm', label: 'Warm', test: (i) => i.status === 'warm' },
          { key: 'hot', label: 'Hot', test: (i) => i.status === 'hot' },
          { key: 'converted', label: 'Converted', test: (i) => i.status === 'converted' },
          { key: 'lost', label: 'Lost', test: (i) => i.status === 'lost' },
        ]}
        filterAllLabel="All types"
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
            sub: [[i.interestType, i.configuration, i.propertyType].filter(Boolean).join(' '), i.preferredLocation].filter(Boolean).join(', '),
            meta: [budgetText(i), i.assignedToName || 'Unassigned'],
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
              subtitle: `Looking to ${(i.interestType || 'Buy').toLowerCase()}: ${[i.configuration, i.propertyType].filter(Boolean).join(' ') || 'any property'}`,
              chips: [
                { icon: 'pin', text: i.preferredLocation || i.city || 'No location yet' },
                { icon: 'rupee', text: budgetText(i) },
                { icon: 'user', text: i.assignedToName || 'Unassigned' },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'properties-match', label: `Matches (${matchedProps.length})` },
              { key: 'projects', label: `Projects (${matchedProjects.length})` },
              { key: 'journey', label: `Activity (${journey.length})` },
            ],
            body: (tab) => {
              if (tab === 'properties-match') {
                return matchedProps.length ? (
                  matchedProps.map((p) => (
                    <DetailCard
                      key={p.id}
                      icon="building"
                      title={p.title}
                      right={<Pill kind="active" label={`${p.matchScore}% match`} />}
                    >
                      <DetailGrid
                        pairs={[
                          ['Project', p.project],
                          ['Location', p.location],
                          ['Price', moneyShort(p.price)],
                          ['Configuration', `${p.configuration}, ${p.area}`],
                          ['Possession', p.possession],
                          ['Type', `${p.propertyType} to ${p.interestType.toLowerCase()}`],
                        ]}
                      />
                      <details className="match-reasons">
                        <summary>
                          Why it matches
                          <span>{plural(p.reasons.length, 'reason')}</span>
                          <Icon name="chevronDown" size={16} />
                        </summary>
                        <CheckList items={p.reasons} />
                      </details>
                    </DetailCard>
                  ))
                ) : (
                  <DetailCard icon="building" title="Matching properties">
                    <EmptyState compact icon="building" title="No matching properties yet" text="Update the location or budget to see matches." />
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
                  <DetailCard icon="clock" title="Calls, notes and follow-ups">
                    <LeadJourney steps={journey} />
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { label: 'Budget', value: budgetText(i) },
                      { label: 'Property', value: i.propertyType || '—' },
                      { label: 'Timeline', value: i.timeline || '—' },
                      { label: 'Activity', value: plural(journey.length, 'entry', 'entries') },
                    ]}
                  />
                  <DetailCard
                    icon="user"
                    title="Contact"
                    right={<EditButton what="lead details" onClick={() => setWizard({ open: true, mode: 'edit', record: i })} />}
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
                  <DetailCard icon="building" title="Requirements">
                    <DetailGrid
                      pairs={[
                        ['Looking to', i.interestType],
                        ['Property Type', i.propertyType],
                        ['Configuration', i.configuration],
                        ['Preferred Location', i.preferredLocation],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.notes} title="Notes" />
                  <HighlightsCard items={i.mustHaves} title="Must-haves" icon="check" />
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
                  onClick: () => callPhone(i.phone),
                },
                { label: 'WhatsApp', icon: 'whatsapp', tone: 'msg', disabled: !i.phone, onClick: () => messageLead(i) },
                { label: 'Assign', icon: 'assign', tone: 'fwd', onClick: () => setAssignTarget(i) },
              ],
            },
          };
        }}
        rowMenu={(i) =>
          [
            { key: 'ai_email', label: 'Draft email with AI', icon: 'mail' },
            { key: 'hot', label: 'Mark as Hot', icon: 'flame' },
            { key: 'site_visit', label: 'Move to Site Visit', icon: 'pin' },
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
        initialValues={wizard.record ? toFormValues(wizard.record) : { ...BLANK_FORM, ...wizard.preset }}
        preview={(v) => ({
          title: v.name.trim() || 'Unnamed lead',
          lines: [
            [v.interestType, v.configuration, v.propertyType].filter(Boolean).join(' '),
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
        subjectSub={followUpTarget ? [[followUpTarget.configuration, followUpTarget.propertyType].filter(Boolean).join(' '), followUpTarget.preferredLocation].filter(Boolean).join(', ') : ''}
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
