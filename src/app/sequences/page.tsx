'use client';

import React, { Suspense, useCallback, useEffect, useId, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, EditButton, EmptyState, Pill, RecordList, StatRow } from '@/components/shared/PageUi';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Modal } from '@/components/shared/Modal';
import { SenderSetup } from '@/components/shared/SenderSetup';
import { AddonGate, type AddonStatusPayload } from '@/components/shared/AddonGate';
import { EmailEditor } from '@/components/shared/EmailEditor';
import { Icon } from '@/lib/icons';
import { budgetText, formatDisplayDate, initials, matchPropertiesForLead, moneyShort, plural, readLeads, type Lead } from '@/lib/lead-store';
import type { EmailAttachmentMeta } from '@/lib/email-variables';

interface StepDraft {
  id: string;
  delayDays: number;
  delayHours: number;
  subjectTpl: string;
  bodyHtmlTpl: string;
  attachments: EmailAttachmentMeta[];
}

interface SequenceItem {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft';
  dailyLimit: number;
  stopOnReply: boolean;
  stopOnSiteVisit: boolean;
  stopOnUnsubscribe: boolean;
  steps: StepDraft[];
  createdAt: string;
  updatedAt: string;
}

interface EnrollmentItem {
  id: string;
  sequenceId: string;
  leadId: string;
  leadName: string;
  leadEmail: string;
  status: string;
  currentStep: number;
  nextRunAt: string | null;
  stoppedReason: string;
  enrolledAt: string;
}

interface LogItem {
  id: string;
  sequenceId: string | null;
  toEmail: string;
  subject: string;
  status: string;
  errorMessage: string;
  sentAt: string | null;
  openedAt: string | null;
  clickedAt: string | null;
  repliedAt: string | null;
  createdAt: string;
}

const BLANK_STEP = (idx: number): StepDraft => ({
  id: `step-${Date.now()}-${idx}`,
  delayDays: idx === 0 ? 0 : 2,
  delayHours: 0,
  subjectTpl: idx === 0 ? '{project} options for {name}' : 'Following up on {project}, {name}',
  bodyHtmlTpl:
    idx === 0
      ? '<p>Hi {name},</p><p>Sharing details for <strong>{project}</strong> ({configuration} in {location}, {price}). Let me know if you would like a floor plan or site visit.</p><p>Regards,<br/>{advisor}</p>'
      : '<p>Hi {name},</p><p>Wanted to check if you had any questions on <strong>{project}</strong>. Happy to arrange a quick walkthrough this week.</p><p>Regards,<br/>{advisor}</p>',
  attachments: [],
});

const STATUS_PILL: Record<SequenceItem['status'], { kind: string; label: string }> = {
  active: { kind: 'active', label: 'Active' },
  paused: { kind: 'warm', label: 'Paused' },
  draft: { kind: 'draft', label: 'Draft' },
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, ' ');
const logKind = (status: string) => (status === 'failed' || status === 'bounced' ? 'hot' : status === 'replied' ? 'active' : 'scheduled');

function delayText(days: number, hours: number, first: boolean) {
  if (!days && !hours) return first ? 'Sent right away' : 'Sent with the step before';
  return `After ${[days ? plural(days, 'day') : '', hours ? plural(hours, 'hour') : ''].filter(Boolean).join(' ')}`;
}

function SequencesInner({ status, reloadAddon }: { status: AddonStatusPayload; reloadAddon: () => Promise<void> }) {
  const { showToast } = useShell();
  const fieldId = useId();
  const [sequences, setSequences] = useState<SequenceItem[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seqName, setSeqName] = useState('');
  const [seqDesc, setSeqDesc] = useState('');
  const [seqStatus, setSeqStatus] = useState<'active' | 'paused' | 'draft'>('active');
  const [dailyLimit, setDailyLimit] = useState(50);
  const [stopOnReply, setStopOnReply] = useState(true);
  const [stopOnSiteVisit, setStopOnSiteVisit] = useState(true);
  const [stopOnUnsubscribe, setStopOnUnsubscribe] = useState(true);
  const [steps, setSteps] = useState<StepDraft[]>([BLANK_STEP(0)]);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const [enrolTarget, setEnrolTarget] = useState<SequenceItem | null>(null);
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Record<string, boolean>>({});
  const [enrolling, setEnrolling] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SequenceItem | null>(null);
  const [runningTick, setRunningTick] = useState(false);
  const [leadQuery, setLeadQuery] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sequences', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setSequences(d.sequences || []);
        setEnrollments(d.enrollments || []);
        setLogs(d.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    setAllLeads(readLeads());
  }, [reload]);

  const openCreate = () => {
    setEditingId(null);
    setSeqName('');
    setSeqDesc('');
    setSeqStatus('active');
    setDailyLimit(50);
    setStopOnReply(true);
    setStopOnSiteVisit(true);
    setStopOnUnsubscribe(true);
    setSteps([BLANK_STEP(0)]);
    setActiveStepIdx(0);
    setBuilderOpen(true);
  };

  const openEdit = (s: SequenceItem) => {
    setEditingId(s.id);
    setSeqName(s.name);
    setSeqDesc(s.description);
    setSeqStatus(s.status);
    setDailyLimit(s.dailyLimit);
    setStopOnReply(s.stopOnReply);
    setStopOnSiteVisit(s.stopOnSiteVisit);
    setStopOnUnsubscribe(s.stopOnUnsubscribe);
    setSteps(s.steps.length ? s.steps : [BLANK_STEP(0)]);
    setActiveStepIdx(0);
    setBuilderOpen(true);
  };

  const handleSaveSequence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seqName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          name: seqName.trim(),
          description: seqDesc.trim(),
          status: seqStatus,
          dailyLimit,
          stopOnReply,
          stopOnSiteVisit,
          stopOnUnsubscribe,
          steps,
        }),
      });
      if (res.ok) {
        setBuilderOpen(false);
        await reload();
        showToast(editingId ? 'Sequence updated.' : 'Sequence created.');
      }
    } finally {
      setSaving(false);
    }
  };

  const togglePause = async (s: SequenceItem) => {
    const nextStatus = s.status === 'active' ? 'paused' : 'active';
    const res = await fetch('/api/sequences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...s, status: nextStatus }),
    });
    if (res.ok) {
      await reload();
      showToast(nextStatus === 'active' ? 'Sequence activated.' : 'Sequence paused.');
    }
  };

  const duplicateSequence = async (s: SequenceItem) => {
    const res = await fetch('/api/sequences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate', sourceId: s.id }),
    });
    if (res.ok) {
      await reload();
      showToast('Sequence duplicated.');
    }
  };

  const handleEnrol = async () => {
    if (!enrolTarget) return;
    const picked = allLeads.filter((l) => selectedLeadIds[l.id]);
    if (!picked.length) return;
    setEnrolling(true);
    try {
      const payloadLeads = picked.map((l) => {
        const top = matchPropertiesForLead(l)[0];
        return {
          leadId: l.id,
          leadName: l.name,
          leadEmail: l.email,
          leadContext: {
            name: l.name,
            project: top?.project || top?.title || '',
            price: top ? moneyShort(top.price) : budgetText(l),
            location: l.preferredLocation || l.city || '',
            configuration: l.configuration || l.propertyType || '',
            advisor: l.assignedToName || status.account.senderName,
          },
        };
      });
      const res = await fetch('/api/sequences/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequenceId: enrolTarget.id, leads: payloadLeads }),
      });
      const d = await res.json();
      if (res.ok) {
        setEnrolTarget(null);
        setSelectedLeadIds({});
        await reload();
        showToast(
          `${plural(d.enrolled, 'lead')} enrolled.${d.skippedDuplicates ? ` ${d.skippedDuplicates} already in this sequence.` : ''}`
        );
      }
    } finally {
      setEnrolling(false);
    }
  };

  const runDueSteps = async () => {
    setRunningTick(true);
    try {
      const res = await fetch('/api/sequences/tick', { method: 'POST' });
      const d = await res.json();
      await reload();
      await reloadAddon();
      showToast(d.processed ? `${plural(d.processed, 'due email')} processed.` : 'No emails are due right now.');
    } finally {
      setRunningTick(false);
    }
  };

  const updateStep = (idx: number, patch: Partial<StepDraft>) => {
    setSteps((prev) => prev.map((st, i) => (i === idx ? { ...st, ...patch } : st)));
  };

  const activeStep = steps[activeStepIdx] || steps[0];

  const openEnrol = (sequence: SequenceItem) => {
    setSelectedLeadIds({});
    setLeadQuery('');
    setAllLeads(readLeads());
    setEnrolTarget(sequence);
  };

  const removeStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
    setActiveStepIdx((cur) => Math.max(0, cur > idx || cur === steps.length - 1 ? cur - 1 : cur));
  };

  const stopForVisit = async (e: EnrollmentItem) => {
    await fetch('/api/sequences/enroll', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'site_visit_booked', leadId: e.leadId }),
    });
    await reload();
    showToast(`Emails to ${e.leadName || e.leadEmail} stopped.`);
  };

  const pickedCount = Object.values(selectedLeadIds).filter(Boolean).length;
  const leadNeedle = leadQuery.trim().toLowerCase();
  const leadChoices = allLeads.filter((l) => !leadNeedle || `${l.name} ${l.email} ${l.preferredLocation}`.toLowerCase().includes(leadNeedle));

  return (
    <>
      <SplitPage<SequenceItem>
        pageKey="sequences"
        listTitle="Email Sequences"
        pluralLabel="Sequences"
        singularLabel="Sequence"
        addLabel="New Sequence"
        searchPlaceholder="Search sequences..."
        subtitle={(items) => `${plural(items.length, 'sequence')}, ${items.filter((i) => i.status === 'active').length} active`}
        items={sequences}
        loading={loading}
        onAdd={openCreate}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'active', label: 'Active', test: (i) => i.status === 'active' },
          { key: 'paused', label: 'Paused', test: (i) => i.status === 'paused' },
          { key: 'draft', label: 'Draft', test: (i) => i.status === 'draft' },
        ]}
        searchText={(i) => `${i.name} ${i.description}`}
        renderRow={(i) => ({
          tile: initials(i.name),
          name: i.name,
          pill: <Pill {...STATUS_PILL[i.status]} />,
          sub: `${plural(i.steps.length, 'step')}, up to ${i.dailyLimit} emails a day`,
          meta: [`${enrollments.filter((e) => e.sequenceId === i.id).length} enrolled`, `Updated ${formatDisplayDate(i.updatedAt)}`],
        })}
        rowMenu={(i) => [
          { key: 'enrol', label: 'Enrol Leads', icon: 'userPlus' },
          { key: 'toggle', label: i.status === 'active' ? 'Pause Sequence' : 'Activate Sequence', icon: i.status === 'active' ? 'pause' : 'play' },
          { key: 'duplicate', label: 'Duplicate', icon: 'copy' },
          { key: 'edit', label: 'Edit Sequence', icon: 'edit' },
          { key: 'delete', label: 'Delete Sequence', icon: 'trash', danger: true },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'enrol') openEnrol(item);
          else if (key === 'toggle') togglePause(item);
          else if (key === 'duplicate') duplicateSequence(item);
          else if (key === 'edit') openEdit(item);
          else if (key === 'delete') setDeleteTarget(item);
        }}
        renderDetail={(seq) => {
          const seqEnr = enrollments.filter((e) => e.sequenceId === seq.id);
          const seqLogs = logs.filter((l) => l.sequenceId === seq.id);
          const count = (...statuses: string[]) => String(seqLogs.filter((l) => statuses.includes(l.status)).length);

          return {
            head: {
              avatar: initials(seq.name),
              title: seq.name,
              pill: <Pill {...STATUS_PILL[seq.status]} />,
              subtitle: seq.description || plural(seq.steps.length, 'step'),
              chips: [
                { icon: 'clock', text: `${seq.dailyLimit} a day` },
                { icon: 'users', text: `${seqEnr.length} enrolled` },
                { icon: 'mail', text: `${status.usage.emailsSent} of ${status.account.monthlyEmailLimit} sent this month` },
              ],
            },
            tabs: [
              { key: 'overview', label: `Steps (${seq.steps.length})` },
              { key: 'enrolled', label: `Enrolled (${seqEnr.length})` },
              { key: 'logs', label: `Emails (${seqLogs.length})` },
            ],
            body: (tab) => {
              if (tab === 'enrolled') {
                return (
                  <DetailCard icon="users" title="Enrolled leads">
                    {seqEnr.length === 0 ? (
                      <EmptyState compact icon="users" title="No leads enrolled yet" text="Enrolled leads get each step on its delay." action={{ label: 'Enrol Leads', onClick: () => openEnrol(seq) }} />
                    ) : (
                      <RecordList
                        empty=""
                        rows={seqEnr.map((e) => {
                          const running = e.status === 'active' || e.status === 'paused';
                          return {
                            id: e.id,
                            letters: initials(e.leadName || e.leadEmail),
                            title: e.leadName || e.leadEmail,
                            sub: `Step ${Math.min(e.currentStep + 1, seq.steps.length)} of ${seq.steps.length}, ${e.leadEmail}`,
                            note: e.stoppedReason ? `Stopped: ${capitalise(e.stoppedReason).toLowerCase()}` : undefined,
                            right: (
                              <>
                                <Pill kind={e.status === 'active' ? 'active' : e.status === 'completed' ? 'paid' : 'warm'} label={capitalise(e.status)} />
                                {running && (
                                  <button type="button" className="email-mini-btn" onClick={() => stopForVisit(e)}>
                                    Visit booked
                                  </button>
                                )}
                              </>
                            ),
                          };
                        })}
                      />
                    )}
                  </DetailCard>
                );
              }

              if (tab === 'logs') {
                return (
                  <DetailCard
                    icon="mail"
                    title="Emails"
                    right={
                      <button type="button" className="btn-edit-action" onClick={runDueSteps} disabled={runningTick}>
                        <Icon name="play" size={14} />
                        {runningTick ? 'Sending...' : 'Send due now'}
                      </button>
                    }
                  >
                    {seqLogs.length === 0 ? (
                      <EmptyState compact icon="mail" title="No emails sent yet" text="Each email appears here with its delivery status." />
                    ) : (
                      <RecordList
                        empty=""
                        rows={seqLogs.map((l) => ({
                          id: l.id,
                          icon: 'mail',
                          title: l.subject,
                          sub: `To ${l.toEmail}, ${formatDisplayDate(l.sentAt || l.createdAt)}`,
                          note: l.errorMessage,
                          right: <Pill kind={logKind(l.status)} label={capitalise(l.status)} />,
                        }))}
                      />
                    )}
                  </DetailCard>
                );
              }

              return (
                <>
                  <StatRow
                    cards={[
                      { label: 'Sent', value: count('sent', 'opened', 'clicked', 'replied') },
                      { label: 'Opened', value: count('opened', 'clicked', 'replied') },
                      { label: 'Replied', value: count('replied') },
                      { label: 'Bounced or failed', value: count('bounced', 'failed') },
                    ]}
                  />

                  <DetailCard icon="mail" title="Steps" right={<EditButton what="sequence" onClick={() => openEdit(seq)} />}>
                    <ol className="step-list">
                      {seq.steps.map((st, idx) => (
                        <li key={st.id}>
                          <h4>{st.subjectTpl || 'No subject yet'}</h4>
                          <p>{delayText(st.delayDays, st.delayHours, idx === 0)}</p>
                          <div className="email-preview-html" dangerouslySetInnerHTML={{ __html: st.bodyHtmlTpl }} />
                        </li>
                      ))}
                    </ol>
                  </DetailCard>

                  <DetailCard icon="cog" title="Sending rules">
                    <DetailGrid
                      pairs={[
                        ['Daily Limit', `${seq.dailyLimit} emails`],
                        ['Sent Today', `${status.usage.todaySent} of ${status.account.dailyEmailLimit}`],
                        [
                          'Stops On',
                          [seq.stopOnReply && 'Reply', seq.stopOnSiteVisit && 'Site visit booked', seq.stopOnUnsubscribe && 'Unsubscribe'].filter(Boolean).join(', ') || 'Nothing',
                        ],
                        ['Sender', status.account.senderVerified ? `${status.account.senderName} <${status.account.senderEmail}>` : 'Not set'],
                      ]}
                    />
                    {!status.account.senderVerified && (
                      <SenderSetup
                        onSaved={async () => {
                          await reloadAddon();
                          showToast('Sender saved.');
                        }}
                      />
                    )}
                  </DetailCard>
                </>
              );
            },
            foot: {
              primary: { label: 'Enrol Leads', icon: 'userPlus', onClick: () => openEnrol(seq) },
              quick: [
                {
                  label: seq.status === 'active' ? 'Pause' : 'Activate',
                  icon: seq.status === 'active' ? 'pause' : 'play',
                  tone: 'fwd',
                  onClick: () => togglePause(seq),
                },
                { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => openEdit(seq) },
                { label: 'Send due', icon: 'send', tone: 'fwd', disabled: runningTick, onClick: runDueSteps },
              ],
            },
          };
        }}
      />

      <Modal
        open={builderOpen}
        title={editingId ? 'Edit sequence' : 'New sequence'}
        width={740}
        onClose={() => setBuilderOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary-desktop" onClick={() => setBuilderOpen(false)}>
              Cancel
            </button>
            <button type="submit" form={`${fieldId}-builder`} className="btn-primary-desktop" disabled={saving}>
              {saving ? 'Saving...' : 'Save sequence'}
            </button>
          </>
        }
      >
        <form id={`${fieldId}-builder`} className="modal-stack" onSubmit={handleSaveSequence}>
          <div className="form-group">
            <label htmlFor={`${fieldId}-name`}>Name</label>
            <input id={`${fieldId}-name`} type="text" required value={seqName} onChange={(e) => setSeqName(e.target.value)} placeholder="e.g. 2 BHK Wakad buyers" />
          </div>
          <div className="form-group">
            <label htmlFor={`${fieldId}-desc`}>Description (optional)</label>
            <input id={`${fieldId}-desc`} type="text" value={seqDesc} onChange={(e) => setSeqDesc(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor={`${fieldId}-status`}>Status</label>
              <span className="field-select">
                <select id={`${fieldId}-status`} value={seqStatus} onChange={(e) => setSeqStatus(e.target.value as SequenceItem['status'])}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="draft">Draft</option>
                </select>
                <Icon name="chevronDown" size={16} />
              </span>
            </div>
            <div className="form-group">
              <label htmlFor={`${fieldId}-limit`}>Emails a day, at most</label>
              <input id={`${fieldId}-limit`} type="number" min={1} max={500} value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value || 50))} />
            </div>
          </div>
          <fieldset className="check-row">
            <legend>Stop emailing a lead when they</legend>
            <label>
              <input type="checkbox" checked={stopOnReply} onChange={(e) => setStopOnReply(e.target.checked)} /> Reply
            </label>
            <label>
              <input type="checkbox" checked={stopOnSiteVisit} onChange={(e) => setStopOnSiteVisit(e.target.checked)} /> Book a site visit
            </label>
            <label>
              <input type="checkbox" checked={stopOnUnsubscribe} onChange={(e) => setStopOnUnsubscribe(e.target.checked)} /> Unsubscribe
            </label>
          </fieldset>

          <div className="step-tabs">
            {steps.map((st, idx) => (
              <button key={st.id} type="button" aria-pressed={idx === activeStepIdx} className={`email-mini-btn ${idx === activeStepIdx ? 'is-active' : ''}`} onClick={() => setActiveStepIdx(idx)}>
                Step {idx + 1}
              </button>
            ))}
            <button
              type="button"
              className="email-mini-btn"
              onClick={() => {
                setSteps([...steps, BLANK_STEP(steps.length)]);
                setActiveStepIdx(steps.length);
              }}
            >
              <Icon name="plus" size={13} /> Add step
            </button>
            {steps.length > 1 && (
              <button type="button" className="email-mini-btn step-remove" onClick={() => removeStep(activeStepIdx)}>
                Remove step {activeStepIdx + 1}
              </button>
            )}
          </div>

          {activeStep && (
            <React.Fragment key={activeStep.id}>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor={`${fieldId}-days`}>Wait days</label>
                  <input
                    id={`${fieldId}-days`}
                    type="number"
                    min={0}
                    value={activeStep.delayDays}
                    onChange={(e) => updateStep(activeStepIdx, { delayDays: Math.max(0, Number(e.target.value || 0)) })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor={`${fieldId}-hours`}>Wait hours</label>
                  <input
                    id={`${fieldId}-hours`}
                    type="number"
                    min={0}
                    max={23}
                    value={activeStep.delayHours}
                    onChange={(e) => updateStep(activeStepIdx, { delayHours: Math.max(0, Number(e.target.value || 0)) })}
                  />
                </div>
              </div>

              <EmailEditor
                subject={activeStep.subjectTpl}
                bodyHtml={activeStep.bodyHtmlTpl}
                attachments={activeStep.attachments}
                onChangeSubject={(v) => updateStep(activeStepIdx, { subjectTpl: v })}
                onChangeBodyHtml={(v) => updateStep(activeStepIdx, { bodyHtmlTpl: v })}
                onChangeAttachments={(v) => updateStep(activeStepIdx, { attachments: v })}
                previewContext={{ name: 'Siddharth Kapoor', project: 'Bayview Residences', price: '₹4.5Cr', location: 'Bandra West', configuration: '3 BHK', advisor: status.account.senderName }}
              />
            </React.Fragment>
          )}
        </form>
      </Modal>

      <Modal
        open={!!enrolTarget}
        title={`Enrol leads in ${enrolTarget?.name || 'sequence'}`}
        width={540}
        onClose={() => setEnrolTarget(null)}
        footer={
          <>
            <button type="button" className="btn-secondary-desktop" onClick={() => setEnrolTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary-desktop" disabled={enrolling || !pickedCount} onClick={handleEnrol}>
              {enrolling ? 'Enrolling...' : pickedCount ? `Enrol ${plural(pickedCount, 'lead')}` : 'Enrol leads'}
            </button>
          </>
        }
      >
        <div className="compact-search-bar">
          <Icon name="search" size={15} />
          <input type="text" value={leadQuery} onChange={(e) => setLeadQuery(e.target.value)} placeholder="Search leads..." aria-label="Search leads" />
        </div>
        {leadChoices.length ? (
          <ul className="pick-list">
            {leadChoices.map((l) => (
              <li key={l.id}>
                <label className={l.email ? '' : 'is-disabled'}>
                  <input
                    type="checkbox"
                    disabled={!l.email}
                    checked={!!selectedLeadIds[l.id]}
                    onChange={(e) => setSelectedLeadIds((p) => ({ ...p, [l.id]: e.target.checked }))}
                  />
                  <span>
                    <b>{l.name}</b>
                    <small>{l.email || 'No email address, so this lead cannot be enrolled'}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sp-none">No leads match this search.</p>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'sequence'}?`}
        text="This deletes the sequence and stops its emails to every enrolled lead."
        confirm="Delete"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await fetch(`/api/sequences?id=${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
          setDeleteTarget(null);
          await reload();
          showToast('Sequence deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function SequencesPage() {
  // On phones the page title is in the top bar.
  const heading = useShell().layout === 'mobile' ? 'h2' : 'h1';
  return (
    <Suspense fallback={null}>
      <AddonGate featureTitle="email sequences" heading={heading}>{({ status, reload }) => <SequencesInner status={status} reloadAddon={reload} />}</AddonGate>
    </Suspense>
  );
}
