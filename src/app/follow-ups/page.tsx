'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, LeadJourney, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { Icon } from '@/lib/icons';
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
      { key: 'dueDate', type: 'text', label: 'Due date', placeholder: 'YYYY-MM-DD', max: 20, half: true },
      { key: 'dueTime', type: 'text', label: 'Due time', placeholder: '11:00 AM', max: 20, half: true },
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
  dueDate: new Date().toISOString().slice(0, 10),
  dueTime: '11:00 AM',
  assignedAgent: 'Aarav Kulkarni',
  project: '',
};

function FollowUpsContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const [items, setItems] = useState<FollowUpItem[]>([]);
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
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const counts = useMemo(
    () => ({
      overdue: items.filter((i) => i.bucket === 'overdue').length,
      today: items.filter((i) => i.bucket === 'today').length,
      upcoming: items.filter((i) => i.bucket === 'upcoming').length,
      completed: items.filter((i) => i.bucket === 'completed').length,
    }),
    [items]
  );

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

  const openWhatsApp = (phone: string, text: string) => {
    const digits = phone.replace(/\D+/g, '');
    if (!digits) return;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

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
      setFormErr('Next follow-up date is required for an open lead.');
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
      const todayIso = now.toISOString().slice(0, 10);
      addFollowUpItem({
        buyerName: completeTarget.buyerName,
        buyerPhone: completeTarget.buyerPhone,
        buyerEmail: completeTarget.buyerEmail,
        type: nextType,
        dueDate: nextDate.trim(),
        dueTime: nextTime || '11:00 AM',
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
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: 8 }}>
      <div style={{ flex: 'none' }}>
        <StatRow
          cards={[
            { icon: 'alertCircle', label: 'Overdue', value: String(counts.overdue), tone: 'amber' },
            { icon: 'clock', label: 'Due Today', value: String(counts.today), tone: 'blue' },
            { icon: 'calendar', label: 'Upcoming', value: String(counts.upcoming), tone: 'purple' },
            { icon: 'checkCircle', label: 'Completed', value: String(counts.completed), tone: 'green' },
          ]}
        />
      </div>

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <SplitPage<FollowUpItem>
          pageKey="follow-ups"
          listTitle="Follow-ups"
          pluralLabel="Follow-ups"
          addLabel="Add Follow-up"
          searchPlaceholder="Search buyer, project, agent..."
          subtitle={(list) => `${plural(list.length, 'follow-up')} · ${counts.overdue} overdue`}
          items={items}
          onAdd={() => setWizardOpen(true)}
          onCallRow={(f) => {
            if (f.buyerPhone) window.location.href = `tel:${f.buyerPhone.replace(/\s+/g, '')}`;
          }}
          onWhatsAppRow={(f) => openWhatsApp(f.buyerPhone, `Hi ${f.buyerName}, following up on ${f.project}.`)}
          tabs={[
            { key: 'today', label: 'Today', test: (i) => i.bucket === 'today' || i.bucket === 'overdue' },
            { key: 'overdue', label: 'Overdue', test: (i) => i.bucket === 'overdue' },
            { key: 'upcoming', label: 'Upcoming', test: (i) => i.bucket === 'upcoming' },
            { key: 'completed', label: 'Completed', test: (i) => i.bucket === 'completed' },
          ]}
          filterAllLabel="All Filters"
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
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {isOverdue && <Pill kind="hot" label="Overdue" />}
                  <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />
                </span>
              ),
              sub: `${i.type} · ${i.project}`,
              meta: `${isOverdue ? `Overdue (${i.dueDate} ${i.dueTime})` : `${i.dueDate} · ${i.dueTime}`} • ${i.assignedAgent}`,
            };
          }}
          renderDetail={(i) => {
            const isOverdue = i.bucket === 'overdue';
            return {
              head: {
                avatar: initials(i.buyerName),
                title: i.buyerName,
                pill: (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {isOverdue && <Pill kind="hot" label="Overdue" />}
                    <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />
                  </span>
                ),
                subtitle: `${i.buyerPhone || 'No phone'} · ${i.project}`,
                chips: [
                  { icon: 'clock', text: `${i.dueDate} · ${i.dueTime}` },
                  { icon: 'user', text: i.assignedAgent },
                ],
              },
              tabs: [
                { key: 'overview', label: 'Overview' },
                { key: 'conversations', label: `Past Conversations (${i.conversations.length})` },
              ],
              body: (tab) => {
                if (tab === 'conversations') {
                  return (
                    <DetailCard icon="clock" title="Past Conversations">
                      <LeadJourney steps={i.conversations} />
                    </DetailCard>
                  );
                }
                return (
                  <>
                    <DetailCard icon="clock" title="Follow-up Info">
                      <DetailGrid
                        pairs={[
                          ['Due Date & Time', `${i.dueDate} · ${i.dueTime}`],
                          ['Type', i.type],
                          ['Priority', i.priority],
                          ['Assigned Agent', i.assignedAgent],
                        ]}
                      />
                    </DetailCard>
                    <DetailCard icon="building" title="Lead & Property Context">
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
                primary: { label: 'Complete Follow-up', icon: 'checkCircle', onClick: () => openCompleteModal(i) },
                quick: [
                  {
                    label: 'Call',
                    icon: 'phone',
                    tone: 'call',
                    disabled: !i.buyerPhone,
                    onClick: () => {
                      if (i.buyerPhone) window.location.href = `tel:${i.buyerPhone.replace(/\s+/g, '')}`;
                    },
                  },
                  { label: 'WhatsApp', icon: 'whatsapp', tone: 'msg', disabled: !i.buyerPhone, onClick: () => openWhatsApp(i.buyerPhone, `Hi ${i.buyerName}, following up on ${i.project}.`) },
                  { label: 'Site Visit', icon: 'pin', tone: 'fwd', onClick: () => handleScheduleSiteVisit(i) },
                  { label: 'More', icon: 'more', tone: 'more', onClick: () => {} },
                ],
              },
            };
          }}
          rowMenu={() => [
            { key: 'complete', label: 'Complete Follow-up', icon: 'checkCircle' },
            { key: 'site-visit', label: 'Schedule Site Visit', icon: 'pin' },
            { key: 'deal', label: 'Convert to Deal', icon: 'briefcase' },
          ]}
          onRowMenu={(key, item) => {
            if (key === 'complete') return openCompleteModal(item);
            if (key === 'site-visit') return handleScheduleSiteVisit(item);
            if (key === 'deal') return handleConvertToDeal(item);
          }}
        />
      </div>

      {completeTarget && (
        <div
          className="modal-overlay item-dialog-overlay sheet-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCompleteTarget(null);
          }}
        >
          <div className="modal-card item-dialog" role="dialog" aria-modal="true" aria-label="Complete follow-up" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h3>Complete Follow-up · {completeTarget.buyerName}</h3>
              <button type="button" className="sheet-close-btn" aria-label="Close" onClick={() => setCompleteTarget(null)}>
                <Icon name="close" size={16} stroke={2.5} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="fu-field">
                <label>Outcome</label>
                <div className="bld-chips">
                  {OUTCOMES.map((o) => (
                    <button key={o} type="button" className={`bld-chip ${outcome === o ? 'is-on' : ''}`} onClick={() => setOutcome(o)}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>
              <div className="fu-field">
                <label htmlFor="fu-m-notes">Notes (what was discussed)</label>
                <div className="fu-textarea">
                  <textarea id="fu-m-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Summarize discussion..." />
                </div>
              </div>
              <div className="wiz-row">
                <div className="fu-field">
                  <label htmlFor="fu-m-date">
                    Next follow-up date {completeTarget.leadStage !== 'Converted' && completeTarget.leadStage !== 'Lost' ? '*' : '(optional)'}
                  </label>
                  <div className="bld-input">
                    <input
                      id="fu-m-date"
                      type="date"
                      value={nextDate}
                      onChange={(e) => {
                        setNextDate(e.target.value);
                        setFormErr('');
                      }}
                    />
                  </div>
                </div>
                <div className="fu-field">
                  <label htmlFor="fu-m-time">Next time</label>
                  <div className="bld-input">
                    <input id="fu-m-time" type="time" value={nextTime} onChange={(e) => setNextTime(e.target.value)} />
                  </div>
                </div>
              </div>
              <div className="fu-field">
                <label>Next follow-up type</label>
                <div className="bld-chips">
                  {TYPES.map((t) => (
                    <button key={t} type="button" className={`bld-chip ${nextType === t ? 'is-on' : ''}`} onClick={() => setNextType(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {formErr && (
                <p className="fu-error" role="alert">
                  {formErr}
                </p>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary-desktop" onClick={() => setCompleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary-desktop" onClick={submitCompletion}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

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
          lines: [v.type, `${v.dueDate} · ${v.dueTime}`, v.project],
        })}
        onSave={(v) => {
          const todayIso = new Date().toISOString().slice(0, 10);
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
    </div>
  );
}

export default function FollowUpsPage() {
  return (
    <Suspense fallback={null}>
      <FollowUpsContent />
    </Suspense>
  );
}
