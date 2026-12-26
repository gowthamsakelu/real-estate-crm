'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, LeadJourney, Pill, PillGroup } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { Modal } from '@/components/shared/Modal';
import { callPhone, openWhatsApp } from '@/lib/contact';
import { isoDate, shortDateTime, to12h } from '@/lib/format';
import { initials, plural } from '@/lib/lead-store';
import { saveDeal } from '@/lib/deal-store';
import { saveVisit, INTEREST_PILL } from '@/lib/site-visit-store';
import {
  addFollowUpItem,
  patchFollowUpItem,
  readFollowUpItems,
  type FollowUpBucket,
  type FollowUpItem,
  type FollowUpOutcome,
  type FollowUpPriority,
  type FollowUpType,
} from '@/lib/followup-store';

const OUTCOMES: FollowUpOutcome[] = ['Connected', 'No Answer', 'Call Back', 'Interested', 'Not Interested'];
const TYPES: FollowUpType[] = ['Call', 'WhatsApp', 'Email', 'Meeting'];

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Follow-up',
    title: 'Schedule Follow-up',
    sub: 'Prospect, channel, date, time, and priority.',
    fields: [
      { key: 'buyerName', type: 'text', label: 'Buyer name', placeholder: 'e.g. Siddharth Kapoor', max: 100 },
      { key: 'buyerPhone', type: 'tel', label: 'Phone', placeholder: '+91 98201 44512', max: 30, half: true },
      { key: 'buyerEmail', type: 'email', label: 'Email', placeholder: 'name@example.com', max: 140, half: true },
      { key: 'type', type: 'chips', label: 'Type', options: TYPES },
      { key: 'priority', type: 'chips', label: 'Priority', options: ['High', 'Medium', 'Low'] },
      { key: 'dueDate', type: 'date', label: 'Due date', half: true },
      { key: 'dueTime', type: 'time', label: 'Due time', half: true },
      { key: 'assignedAgent', type: 'text', label: 'Assigned agent', placeholder: 'e.g. Aarav Kulkarni', max: 80, half: true },
      { key: 'project', type: 'text', label: 'Project', placeholder: 'e.g. Bayview Residences', max: 100, half: true },
    ],
  },
];

const BLANK_FORM = {
  buyerName: '',
  buyerPhone: '',
  buyerEmail: '',
  type: 'Call' as FollowUpType,
  priority: 'High' as FollowUpPriority,
  dueDate: isoDate(new Date()),
  dueTime: '11:00 AM',
  assignedAgent: 'Aarav Kulkarni',
  project: '',
};

function ChipField<T extends string>({ label, options, value, onChange }: { label: string; options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="fu-field" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="bld-chips">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} className={`bld-chip ${value === o ? 'is-on' : ''}`} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function FollowUpsContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const [items, setItems] = useState<FollowUpItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<FollowUpItem | null>(null);
  const [outcome, setOutcome] = useState<FollowUpOutcome>('Connected');
  const [notes, setNotes] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [nextTime, setNextTime] = useState('11:00');
  const [nextType, setNextType] = useState<FollowUpType>('Call');
  const [formErr, setFormErr] = useState('');

  const reload = useCallback(() => {
    const raw = readFollowUpItems();
    const rank: Record<FollowUpBucket, number> = { overdue: 0, today: 1, upcoming: 2, completed: 3 };
    raw.sort((a, b) => rank[a.bucket] - rank[b.bucket] || a.dueDate.localeCompare(b.dueDate));
    setItems(raw);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const overdueCount = items.filter((i) => i.bucket === 'overdue').length;

  const filterOptions = useMemo(() => {
    const agents = [...new Set(items.map((i) => i.assignedAgent).filter(Boolean))].sort().map((a) => ({ value: `agent:${a}`, label: `Agent: ${a}` }));
    const projects = [...new Set(items.map((i) => i.project).filter(Boolean))].sort().map((p) => ({ value: `project:${p}`, label: `Project: ${p}` }));
    return [
      ...TYPES.map((t) => ({ value: `type:${t}`, label: `Type: ${t}` })),
      ...(['High', 'Medium', 'Low'] as const).map((pr) => ({ value: `priority:${pr}`, label: `Priority: ${pr}` })),
      ...agents,
      ...projects,
    ];
  }, [items]);

  const openCompleteModal = (item: FollowUpItem) => {
    setCompleteTarget(item);
    setOutcome('Connected');
    setNotes('');
    setNextDate('');
    setNextTime('11:00');
    setNextType('Call');
    setFormErr('');
  };

  const submitCompletion = () => {
    if (!completeTarget) return;
    const isClosedOrLost = completeTarget.leadStage === 'Converted' || completeTarget.leadStage === 'Lost';
    if (!isClosedOrLost && !nextDate.trim()) {
      setFormErr('Pick the next follow-up date. This lead is still open.');
      return;
    }
    const now = new Date();
    const convStep = {
      date: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      type: completeTarget.type === 'WhatsApp' ? ('whatsapp' as const) : completeTarget.type === 'Email' ? ('email' as const) : ('call' as const),
      iconBg: 'icon-green',
      title: `${completeTarget.type}: ${outcome}`,
      desc: notes.trim() || `Completed follow-up (${outcome}).`,
      author: `By ${completeTarget.assignedAgent}`,
    };

    patchFollowUpItem(completeTarget.id, {
      bucket: 'completed',
      outcome,
      completionNotes: notes.trim(),
      conversations: [convStep, ...(completeTarget.conversations || [])],
    });

    if (!isClosedOrLost && nextDate.trim()) {
      const todayIso = isoDate(now);
      addFollowUpItem({
        buyerName: completeTarget.buyerName,
        buyerPhone: completeTarget.buyerPhone,
        buyerEmail: completeTarget.buyerEmail,
        type: nextType,
        dueDate: nextDate.trim(),
        dueTime: to12h(nextTime) || '11:00 AM',
        bucket: nextDate.trim() === todayIso ? 'today' : 'upcoming',
        priority: completeTarget.priority,
        assignedAgent: completeTarget.assignedAgent,
        project: completeTarget.project,
        interestedProperty: completeTarget.interestedProperty,
        budget: completeTarget.budget,
        leadStage: outcome === 'Interested' ? 'Hot' : completeTarget.leadStage,
        interestTag: outcome === 'Interested' ? 'Hot' : completeTarget.interestTag,
        lastSiteVisit: completeTarget.lastSiteVisit,
        initialNote: notes.trim() || `Follow-up scheduled after ${outcome}.`,
      });
    }

    setCompleteTarget(null);
    reload();
    showToast('Follow-up completed.');
  };

  const nextRequired = !!completeTarget && completeTarget.leadStage !== 'Converted' && completeTarget.leadStage !== 'Lost';

  const handleScheduleSiteVisit = (item: FollowUpItem) => {
    const created = saveVisit({
      buyerName: item.buyerName,
      buyerPhone: item.buyerPhone,
      buyerEmail: item.buyerEmail,
      projectOrUnit: item.interestedProperty || item.project,
      location: item.project,
      assignedAgent: item.assignedAgent,
      budget: item.budget,
    });
    showToast(`Site visit ${created.id} scheduled.`);
    router.push(`/site-visits?selected=${encodeURIComponent(created.id)}`);
  };

  const handleConvertToDeal = (item: FollowUpItem) => {
    const created = saveDeal({
      title: `${item.buyerName} — ${item.project}`,
      clientName: item.buyerName,
      clientPhone: item.buyerPhone,
      clientEmail: item.buyerEmail,
      source: 'Follow-up',
      nextFollowUp: 'Tomorrow',
      buyerBudget: item.budget,
      buyerRequirements: item.interestedProperty,
      coApplicants: [],
      projectName: item.project,
      tower: 'Tower A',
      unitNumber: 'TBD',
      unitAvailability: 'Reserved',
      propertyTitle: item.interestedProperty || item.project,
      location: item.project,
      propertyType: 'Apartment',
      stage: 'negotiation',
      dealValue: 0,
      bookingAmount: 0,
      receivedAmount: 0,
      commissionAmount: 0,
      advisorName: item.assignedAgent,
      expectedCloseDate: '',
      paymentMode: 'TBD',
      notes: item.completionNotes || `Converted from follow-up ${item.id}.`,
    });
    showToast(`Converted to Deal ${created.id}.`);
    router.push(`/deals?selected=${encodeURIComponent(created.id)}`);
  };

  return (
    <>
      <SplitPage<FollowUpItem>
        pageKey="follow-ups"
        listTitle="Follow-ups"
        pluralLabel="Follow-ups"
        singularLabel="Follow-up"
        loading={loading}
        addLabel="Add Follow-up"
        searchPlaceholder="Search buyer, project, agent..."
        subtitle={(list) => `${plural(list.length, 'follow-up')}, ${overdueCount} overdue`}
        items={items}
        onAdd={() => setWizardOpen(true)}
        onCallRow={(f) => callPhone(f.buyerPhone)}
        onWhatsAppRow={(f) => openWhatsApp(f.buyerPhone, `Hi ${f.buyerName}, following up on ${f.project}.`)}
        tabs={[
          { key: 'today', label: 'To do', test: (i) => i.bucket === 'today' || i.bucket === 'overdue' },
          { key: 'overdue', label: 'Overdue', test: (i) => i.bucket === 'overdue' },
          { key: 'upcoming', label: 'Upcoming', test: (i) => i.bucket === 'upcoming' },
          { key: 'completed', label: 'Completed', test: (i) => i.bucket === 'completed' },
        ]}
        filterAllLabel="All follow-ups"
        filterOptions={filterOptions}
        filterTest={(i, val) => {
          if (val.startsWith('agent:')) return i.assignedAgent === val.slice(6);
          if (val.startsWith('type:')) return i.type === val.slice(5);
          if (val.startsWith('priority:')) return i.priority === val.slice(9);
          if (val.startsWith('project:')) return i.project === val.slice(8);
          return true;
        }}
        searchText={(i) => `${i.id} ${i.buyerName} ${i.buyerPhone} ${i.project} ${i.assignedAgent} ${i.type}`}
        renderRow={(i) => {
          const isOverdue = i.bucket === 'overdue';
          return {
            tile: initials(i.buyerName),
            name: i.buyerName,
            pill: (
              <PillGroup>
                {isOverdue && <Pill kind="hot" label="Overdue" />}
                <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />
              </PillGroup>
            ),
            sub: `${i.type}, ${i.project}`,
            meta: [shortDateTime(i.dueDate, i.dueTime), i.assignedAgent],
          };
        }}
        renderDetail={(i) => {
          const isOverdue = i.bucket === 'overdue';
          return {
            head: {
              avatar: initials(i.buyerName),
              title: i.buyerName,
              pill: (
                <PillGroup>
                  {isOverdue && <Pill kind="hot" label="Overdue" />}
                  <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />
                </PillGroup>
              ),
              subtitle: `${i.type}, ${i.project}`,
              chips: [
                { icon: 'clock', text: shortDateTime(i.dueDate, i.dueTime) },
                { icon: 'user', text: i.assignedAgent },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'conversations', label: `Conversations (${i.conversations.length})` },
            ],
            body: (tab) => {
              if (tab === 'conversations') {
                return (
                  <DetailCard icon="clock" title="Conversations">
                    <LeadJourney steps={i.conversations} />
                  </DetailCard>
                );
              }
              return (
                <>
                  <DetailCard icon="clock" title="Follow-up">
                    <DetailGrid
                      pairs={[
                        ['Due', shortDateTime(i.dueDate, i.dueTime)],
                        ['Type', i.type],
                        ['Priority', i.priority],
                        ['Assigned Agent', i.assignedAgent],
                        ['Phone', i.buyerPhone],
                        ['Email', i.buyerEmail],
                        ['Outcome', i.outcome],
                        ['Outcome Notes', i.completionNotes],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard icon="building" title="Requirement">
                    <DetailGrid
                      pairs={[
                        ['Budget', i.budget],
                        ['Interested Property', i.interestedProperty],
                        ['Lead Stage', i.leadStage],
                        ['Last Site Visit', i.lastSiteVisit],
                      ]}
                    />
                  </DetailCard>
                </>
              );
            },
            foot: {
              primary: i.bucket === 'completed' ? undefined : { label: 'Complete Follow-up', icon: 'checkCircle', onClick: () => openCompleteModal(i) },
              quick: [
                {
                  label: 'Call',
                  icon: 'phone',
                  tone: 'call',
                  disabled: !i.buyerPhone,
                  onClick: () => callPhone(i.buyerPhone),
                },
                { label: 'WhatsApp', icon: 'whatsapp', tone: 'msg', disabled: !i.buyerPhone, onClick: () => openWhatsApp(i.buyerPhone, `Hi ${i.buyerName}, following up on ${i.project}.`) },
                { label: 'Site Visit', icon: 'pin', tone: 'fwd', onClick: () => handleScheduleSiteVisit(i) },
              ],
            },
          };
        }}
        rowMenu={(i) => [
          ...(i.bucket === 'completed' ? [] : [{ key: 'complete', label: 'Complete Follow-up', icon: 'checkCircle' }]),
          { key: 'site-visit', label: 'Schedule Site Visit', icon: 'pin' },
          { key: 'deal', label: 'Convert to Deal', icon: 'briefcase' },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'complete') return openCompleteModal(item);
          if (key === 'site-visit') return handleScheduleSiteVisit(item);
          if (key === 'deal') return handleConvertToDeal(item);
        }}
      />

      <Modal
        open={!!completeTarget}
        title={`Complete follow-up with ${completeTarget?.buyerName || ''}`}
        width={520}
        onClose={() => setCompleteTarget(null)}
        footer={
          <>
            <button type="button" className="btn-secondary-desktop" onClick={() => setCompleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary-desktop" onClick={submitCompletion}>
              Complete follow-up
            </button>
          </>
        }
      >
        <ChipField label="Outcome" options={OUTCOMES} value={outcome} onChange={setOutcome} />
        <div className="fu-field">
          <label htmlFor="fu-m-notes">What was discussed</label>
          <div className="fu-textarea">
            <textarea id="fu-m-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key points, objections, next steps" />
          </div>
        </div>
        <div className="wiz-row">
          <div className="fu-field">
            <label htmlFor="fu-m-date">Next follow-up date{nextRequired ? '' : ' (optional)'}</label>
            <div className="bld-input">
              <input
                id="fu-m-date"
                type="date"
                value={nextDate}
                aria-required={nextRequired}
                aria-invalid={!!formErr}
                aria-describedby={formErr ? 'fu-m-error' : undefined}
                onChange={(e) => {
                  setNextDate(e.target.value);
                  setFormErr('');
                }}
              />
            </div>
          </div>
          <div className="fu-field">
            <label htmlFor="fu-m-time">Time</label>
            <div className="bld-input">
              <input id="fu-m-time" type="time" value={nextTime} onChange={(e) => setNextTime(e.target.value)} />
            </div>
          </div>
        </div>
        {formErr && (
          <p className="fu-error" role="alert" id="fu-m-error">
            {formErr}
          </p>
        )}
        <ChipField label="Next follow-up type" options={TYPES} value={nextType} onChange={setNextType} />
      </Modal>

      <WizardModal
        key={`fu-wiz-${wizardOpen}`}
        open={wizardOpen}
        mode="add"
        noun="follow-up"
        requiredKey="buyerName"
        required={['buyerName', 'dueDate']}
        steps={WIZARD_STEPS}
        initialValues={BLANK_FORM}
        preview={(v) => ({
          title: v.buyerName.trim() || 'New follow-up',
          lines: [v.type, shortDateTime(v.dueDate, v.dueTime), v.project],
        })}
        onSave={(v) => {
          const todayIso = isoDate(new Date());
          addFollowUpItem({
            buyerName: v.buyerName.trim(),
            buyerPhone: v.buyerPhone.trim(),
            buyerEmail: v.buyerEmail.trim(),
            type: v.type,
            dueDate: v.dueDate.trim(),
            dueTime: v.dueTime.trim(),
            bucket: v.dueDate.trim() < todayIso ? 'overdue' : v.dueDate.trim() === todayIso ? 'today' : 'upcoming',
            priority: v.priority,
            assignedAgent: v.assignedAgent.trim() || 'Aarav Kulkarni',
            project: v.project.trim() || 'General Portfolio',
            interestedProperty: v.project.trim() || 'General Portfolio',
            budget: '—',
            leadStage: 'Contacted',
            interestTag: 'Warm',
            lastSiteVisit: 'Not visited yet',
          });
          setWizardOpen(false);
          reload();
          showToast('Follow-up scheduled.');
        }}
        onClose={() => setWizardOpen(false)}
      />
    </>
  );
}

export default function FollowUpsPage() {
  return (
    <Suspense fallback={null}>
      <FollowUpsContent />
    </Suspense>
  );
}
