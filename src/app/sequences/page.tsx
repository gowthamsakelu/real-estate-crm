'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, Pill, StatRow } from '@/components/shared/PageUi';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { AddonGate, type AddonStatusPayload } from '@/components/shared/AddonGate';
import { EmailEditor } from '@/components/shared/EmailEditor';
import { Icon } from '@/lib/icons';
import { budgetText, formatDisplayDate, matchPropertiesForLead, moneyShort, plural, readLeads, type Lead } from '@/lib/lead-store';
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

function SequencesInner({ status, reloadAddon }: { status: AddonStatusPayload; reloadAddon: () => Promise<void> }) {
  const { showToast } = useShell();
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
  const [senderEmailInput, setSenderEmailInput] = useState('');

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
          `Enrolled ${d.enrolled}. ${d.skippedDuplicates ? `${d.skippedDuplicates} duplicate(s) blocked.` : ''}`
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
      showToast(`Scheduler processed ${d.processed || 0} due step(s).`);
    } finally {
      setRunningTick(false);
    }
  };

  const updateStep = (idx: number, patch: Partial<StepDraft>) => {
    setSteps((prev) => prev.map((st, i) => (i === idx ? { ...st, ...patch } : st)));
  };

  const activeStep = steps[activeStepIdx] || steps[0];

  return (
    <>
      <SplitPage<SequenceItem>
        pageKey="sequences"
        listTitle="Email Sequences"
        pluralLabel="Sequences"
        addLabel="New Sequence"
        searchPlaceholder="Search sequences..."
        subtitle={(items) => `${plural(items.length, 'sequence')} · ${items.filter((i) => i.status === 'active').length} active`}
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
        renderRow={(i) => {
          const seqEnr = enrollments.filter((e) => e.sequenceId === i.id);
          return {
            tile: i.name.slice(0, 2).toUpperCase(),
            name: i.name,
            pill: <Pill kind={i.status === 'active' ? 'active' : i.status === 'paused' ? 'warm' : 'draft'} label={i.status} />,
            sub: `${i.steps.length} step(s) · Daily cap ${i.dailyLimit}`,
            meta: `${seqEnr.length} enrolled · Updated ${formatDisplayDate(i.updatedAt)}`,
          };
        }}
        rowMenu={(i) => [
          { key: 'enrol', label: 'Enrol Leads', icon: 'userPlus' },
          { key: 'toggle', label: i.status === 'active' ? 'Pause Sequence' : 'Activate Sequence', icon: i.status === 'active' ? 'pause' : 'play' },
          { key: 'duplicate', label: 'Duplicate', icon: 'copy' },
          { key: 'edit', label: 'Edit Steps', icon: 'edit' },
          { key: 'delete', label: 'Delete Sequence', icon: 'trash', danger: true },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'enrol') {
            setSelectedLeadIds({});
            setEnrolTarget(item);
          } else if (key === 'toggle') {
            togglePause(item);
          } else if (key === 'duplicate') {
            duplicateSequence(item);
          } else if (key === 'edit') {
            openEdit(item);
          } else if (key === 'delete') {
            setDeleteTarget(item);
          }
        }}
        renderDetail={(seq) => {
          const seqEnr = enrollments.filter((e) => e.sequenceId === seq.id);
          const seqLogs = logs.filter((l) => l.sequenceId === seq.id);
          const countStatus = (st: string) => seqLogs.filter((l) => l.status === st).length;

          return {
            head: {
              avatar: seq.name.slice(0, 2).toUpperCase(),
              title: seq.name,
              pill: <Pill kind={seq.status === 'active' ? 'active' : seq.status === 'paused' ? 'warm' : 'draft'} label={seq.status} />,
              subtitle: seq.description || `${seq.steps.length}-step automated email sequence`,
              chips: [
                { icon: 'clock', text: `Daily cap: ${seq.dailyLimit}` },
                { icon: 'users', text: `${seqEnr.length} enrolled` },
                { icon: 'mail', text: `${status.usage.emailsSent}/${status.account.monthlyEmailLimit} monthly` },
              ],
            },
            tabs: [
              { key: 'overview', label: `Overview & Steps (${seq.steps.length})` },
              { key: 'enrolled', label: `Enrolled (${seqEnr.length})` },
              { key: 'logs', label: `Tracking (${seqLogs.length})` },
            ],
            body: (tab) => {
              if (tab === 'enrolled') {
                return (
                  <DetailCard
                    icon="users"
                    title="Enrolled Leads"
                    right={
                      <button type="button" className="btn-edit-action" onClick={() => setEnrolTarget(seq)}>
                        <Icon name="userPlus" size={14} />
                        Enrol Leads
                      </button>
                    }
                  >
                    {seqEnr.length === 0 ? (
                      <div className="state-box state-box-compact">
                        <div className="state-box-ico"><Icon name="users" size={18} /></div>
                        <h4>No leads enrolled yet</h4>
                        <p>Enrol one or many leads to start automated follow-ups.</p>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {seqEnr.map((e) => (
                          <div key={e.id} className="email-inline-bar" style={{ justifyContent: 'space-between' }}>
                            <div>
                              <strong style={{ fontSize: 13.5, color: '#0F172A' }}>{e.leadName || e.leadEmail}</strong>
                              <div style={{ fontSize: 12, color: '#64748B' }}>
                                {e.leadEmail} · Step {Math.min(e.currentStep + 1, seq.steps.length)}/{seq.steps.length}
                                {e.stoppedReason ? ` · ${e.stoppedReason}` : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Pill kind={e.status === 'active' ? 'active' : e.status === 'completed' ? 'paid' : 'warm'} label={e.status} />
                              {(e.status === 'active' || e.status === 'paused') && (
                                <button
                                  type="button"
                                  className="email-mini-btn"
                                  onClick={async () => {
                                    await fetch('/api/sequences/enroll', {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ event: 'site_visit_booked', leadId: e.leadId }),
                                    });
                                    await reload();
                                    showToast('Stopped sequence (Site visit booked).');
                                  }}
                                >
                                  Mark Visit Booked
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </DetailCard>
                );
              }

              if (tab === 'logs') {
                return (
                  <DetailCard
                    icon="chart"
                    title="Delivery & Engagement Tracking"
                    right={
                      <button type="button" className="btn-edit-action" onClick={runDueSteps} disabled={runningTick}>
                        <Icon name="play" size={14} />
                        {runningTick ? 'Running...' : 'Run Due Steps'}
                      </button>
                    }
                  >
                    {seqLogs.length === 0 ? (
                      <div className="state-box state-box-compact">
                        <div className="state-box-ico"><Icon name="mail" size={18} /></div>
                        <h4>No emails sent yet</h4>
                        <p>Scheduled steps will appear here with sent, opened, clicked, replied, bounced, and failed statuses.</p>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {seqLogs.map((l) => (
                          <div key={l.id} className="email-inline-bar" style={{ justifyContent: 'space-between' }}>
                            <div>
                              <strong style={{ fontSize: 13 }}>{l.subject}</strong>
                              <div style={{ fontSize: 12, color: '#64748B' }}>
                                To: {l.toEmail} · {formatDisplayDate(l.sentAt || l.createdAt)}
                                {l.errorMessage ? ` · ${l.errorMessage}` : ''}
                              </div>
                            </div>
                            <Pill kind={l.status === 'failed' || l.status === 'bounced' ? 'hot' : l.status === 'replied' ? 'active' : 'scheduled'} label={l.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </DetailCard>
                );
              }

              return (
                <>
                  <StatRow
                    cards={[
                      { icon: 'send', label: 'Sent', value: String(countStatus('sent') + countStatus('opened') + countStatus('clicked') + countStatus('replied')), tone: 'blue' },
                      { icon: 'mail', label: 'Opened', value: String(countStatus('opened') + countStatus('clicked') + countStatus('replied')), tone: 'green' },
                      { icon: 'message', label: 'Replied', value: String(countStatus('replied')), tone: 'purple' },
                      { icon: 'alertCircle', label: 'Bounced / Failed', value: String(countStatus('bounced') + countStatus('failed')), tone: 'amber' },
                    ]}
                  />

                  <DetailCard
                    icon="cog"
                    title="Sequence Rules & Verified Sender"
                    right={
                      <button type="button" className="btn-edit-action" onClick={() => openEdit(seq)}>
                        <Icon name="edit" size={14} />
                        Edit
                      </button>
                    }
                  >
                    <DetailGrid
                      pairs={[
                        ['Daily Limit', `${seq.dailyLimit} emails/day`],
                        ['Stop on Reply', seq.stopOnReply ? 'Yes' : 'No'],
                        ['Stop on Site Visit', seq.stopOnSiteVisit ? 'Yes' : 'No'],
                        ['Stop on Unsubscribe', seq.stopOnUnsubscribe ? 'Yes' : 'No'],
                        ['Verified Sender', status.account.senderVerified ? `${status.account.senderName} <${status.account.senderEmail}>` : 'Not configured'],
                        ['Today Sent', `${status.usage.todaySent} / ${status.account.dailyEmailLimit}`],
                      ]}
                    />
                    {!status.account.senderVerified && (
                      <div className="email-inline-bar" style={{ marginTop: 12 }}>
                        <input
                          type="email"
                          value={senderEmailInput}
                          onChange={(e) => setSenderEmailInput(e.target.value)}
                          placeholder="Enter verified sender email (e.g. you@yourdomain.com)"
                        />
                        <button
                          type="button"
                          className="btn-primary-desktop"
                          style={{ height: 32, padding: '0 12px' }}
                          onClick={async () => {
                            if (!senderEmailInput.trim()) return;
                            await fetch('/api/addon/status', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ senderEmail: senderEmailInput.trim() }),
                            });
                            setSenderEmailInput('');
                            await reloadAddon();
                            showToast('Sender verified.');
                          }}
                        >
                          Save Sender
                        </button>
                      </div>
                    )}
                  </DetailCard>

                  {seq.steps.map((st, idx) => (
                    <DetailCard
                      key={st.id}
                      icon="mail"
                      title={`Step ${idx + 1}: ${st.subjectTpl || 'Untitled'}`}
                      right={<Pill kind="scheduled" label={idx === 0 && st.delayDays === 0 && st.delayHours === 0 ? 'Immediate' : `+${st.delayDays}d ${st.delayHours}h`} />}
                    >
                      <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.55 }} dangerouslySetInnerHTML={{ __html: st.bodyHtmlTpl }} />
                    </DetailCard>
                  ))}
                </>
              );
            },
            foot: {
              primary: { label: 'Enrol Leads', icon: 'userPlus', onClick: () => setEnrolTarget(seq) },
              quick: [
                {
                  label: seq.status === 'active' ? 'Pause' : 'Activate',
                  icon: seq.status === 'active' ? 'pause' : 'play',
                  tone: 'call',
                  onClick: () => togglePause(seq),
                },
                { label: 'Duplicate', icon: 'copy', tone: 'msg', onClick: () => duplicateSequence(seq) },
                { label: 'Run Due', icon: 'send', tone: 'fwd', onClick: runDueSteps },
                { label: 'More', icon: 'more', tone: 'more', onClick: () => openEdit(seq) },
              ],
            },
          };
        }}
      />

      {builderOpen && (
        <div className="modal-overlay item-dialog-overlay sheet-overlay open" onClick={(e) => e.target === e.currentTarget && setBuilderOpen(false)}>
          <div className="modal-card item-dialog" style={{ maxWidth: 740 }} role="dialog" aria-modal="true" aria-label="Sequence Builder">
            <div className="modal-header">
              <div>
                <h3>{editingId ? 'Edit Sequence' : 'Create Sequence'}</h3>
                <p className="modal-sub">Configure multi-step delays, variables, and auto-stop rules.</p>
              </div>
              <button type="button" className="sheet-close-btn" aria-label="Close" onClick={() => setBuilderOpen(false)}>
                <Icon name="close" size={16} stroke={2.5} />
              </button>
            </div>
            <form onSubmit={handleSaveSequence}>
              <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-row-2">
                  <div className="form-group">
                    <label>Sequence Name</label>
                    <input type="text" required value={seqName} onChange={(e) => setSeqName(e.target.value)} placeholder="e.g. 2 BHK Wakad Buyer Nurture" />
                  </div>
                  <div className="form-group">
                    <label>Daily Limit</label>
                    <input type="number" min={1} max={500} value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value || 50))} />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label>Status</label>
                    <select value={seqStatus} onChange={(e) => setSeqStatus(e.target.value as any)}>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Auto-Stop Rules</label>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', paddingTop: 6, fontSize: 12.5 }}>
                      <label><input type="checkbox" checked={stopOnReply} onChange={(e) => setStopOnReply(e.target.checked)} /> Reply</label>
                      <label><input type="checkbox" checked={stopOnSiteVisit} onChange={(e) => setStopOnSiteVisit(e.target.checked)} /> Site Visit</label>
                      <label><input type="checkbox" checked={stopOnUnsubscribe} onChange={(e) => setStopOnUnsubscribe(e.target.checked)} /> Unsubscribe</label>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid #E2E8F0', paddingBottom: 8 }}>
                  {steps.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`email-mini-btn ${idx === activeStepIdx ? 'is-active' : ''}`}
                      onClick={() => setActiveStepIdx(idx)}
                    >
                      Step {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="email-mini-btn"
                    onClick={() => {
                      const next = [...steps, BLANK_STEP(steps.length)];
                      setSteps(next);
                      setActiveStepIdx(next.length - 1);
                    }}
                  >
                    + Add Step
                  </button>
                </div>

                {activeStep && (
                  <>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Delay Days</label>
                        <input
                          type="number"
                          min={0}
                          value={activeStep.delayDays}
                          onChange={(e) => updateStep(activeStepIdx, { delayDays: Math.max(0, Number(e.target.value || 0)) })}
                        />
                      </div>
                      <div className="form-group">
                        <label>Delay Hours</label>
                        <input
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
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary-desktop" onClick={() => setBuilderOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary-desktop" disabled={saving}>{saving ? 'Saving...' : 'Save Sequence'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {enrolTarget && (
        <div className="modal-overlay item-dialog-overlay sheet-overlay open" onClick={(e) => e.target === e.currentTarget && setEnrolTarget(null)}>
          <div className="modal-card item-dialog" style={{ maxWidth: 540 }} role="dialog" aria-modal="true" aria-label="Enrol Leads">
            <div className="modal-header">
              <div>
                <h3>Enrol Leads into {enrolTarget.name}</h3>
                <p className="modal-sub">Duplicate active enrolments are blocked automatically.</p>
              </div>
              <button type="button" className="sheet-close-btn" aria-label="Close" onClick={() => setEnrolTarget(null)}>
                <Icon name="close" size={16} stroke={2.5} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {allLeads.map((l) => (
                <label key={l.id} className="email-inline-bar" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!!selectedLeadIds[l.id]}
                    onChange={(e) => setSelectedLeadIds((p) => ({ ...p, [l.id]: e.target.checked }))}
                  />
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: 13 }}>{l.name}</strong>
                    <div style={{ fontSize: 12, color: '#64748B' }}>{l.email || 'No email'} · {l.configuration} {l.propertyType}</div>
                  </div>
                </label>
              ))}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary-desktop" onClick={() => setEnrolTarget(null)}>Cancel</button>
              <button type="button" className="btn-primary-desktop" disabled={enrolling} onClick={handleEnrol}>
                {enrolling ? 'Enrolling...' : 'Enrol Selected'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name || 'sequence'}?`}
        text="This deletes the sequence and its active enrolments."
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
  return (
    <Suspense fallback={null}>
      <div style={{ padding: 0 }}>
        <AddonGate featureTitle="Email Sequences">
          {({ status, reload }) => <SequencesInner status={status} reloadAddon={reload} />}
        </AddonGate>
      </div>
    </Suspense>
  );
}
