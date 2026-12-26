'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from '@/lib/icons';
import { AddonGate, type AddonStatusPayload } from './AddonGate';
import { EmailEditor } from './EmailEditor';
import { renderTemplateWithFallbacks, type EmailAttachmentMeta } from '@/lib/email-variables';
import { budgetText, matchPropertiesForLead, moneyShort, type Lead } from '@/lib/lead-store';

export function AiEmailModal({
  open,
  lead,
  onClose,
  onSent,
}: {
  open: boolean;
  lead: Lead | null;
  onClose: () => void;
  onSent: (info: { toEmail: string; subject: string }) => void;
}) {
  const [tone, setTone] = useState('Professional');
  const [length, setLength] = useState('Medium');
  const [purpose, setPurpose] = useState('Property Match');
  const [toEmail, setToEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [attachments, setAttachments] = useState<EmailAttachmentMeta[]>([]);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [senderInput, setSenderInput] = useState('');
  const [savingSender, setSavingSender] = useState(false);

  useEffect(() => {
    if (!open || !lead) return;
    setToEmail(lead.email || '');
    setSubject('');
    setBodyHtml('');
    setAttachments([]);
    setErrorMsg('');
  }, [open, lead]);

  if (!open || !lead) return null;

  const matched = matchPropertiesForLead(lead);
  const topMatch = matched[0];
  const previewCtx = {
    name: lead.name,
    project: topMatch?.project || topMatch?.title,
    price: topMatch ? moneyShort(topMatch.price) : budgetText(lead),
    location: lead.preferredLocation || lead.city,
    configuration: lead.configuration || lead.propertyType,
    advisor: lead.assignedToName || 'Estate Advisory Team',
  };

  const handleGenerate = async (reloadStatus: () => Promise<void>) => {
    setErrorMsg('');
    setGenerating(true);
    try {
      const res = await fetch('/api/ai-email/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tone,
          length,
          purpose,
          lead: {
            name: lead.name,
            interestType: lead.interestType,
            propertyType: lead.propertyType,
            configuration: lead.configuration,
            preferredLocation: lead.preferredLocation,
            budgetText: budgetText(lead),
            timeline: lead.timeline,
            notes: lead.notes,
            assignedToName: lead.assignedToName,
          },
          matchedProperties: matched.slice(0, 3).map((m) => ({
            title: m.title,
            project: m.project,
            location: m.location,
            priceText: moneyShort(m.price),
            configuration: m.configuration,
            area: m.area,
            possession: m.possession,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not generate AI email draft.');
        return;
      }
      setSubject(data.subject || '');
      setBodyHtml(data.bodyHtml || '');
      await reloadStatus();
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async (status: AddonStatusPayload, reloadStatus: () => Promise<void>) => {
    if (!status.account.senderVerified) {
      setErrorMsg('Configure and verify your sender email first.');
      return;
    }
    setErrorMsg('');
    setSending(true);
    try {
      const finalSubject = renderTemplateWithFallbacks(subject, previewCtx);
      const finalHtml = renderTemplateWithFallbacks(bodyHtml, previewCtx);
      const res = await fetch('/api/ai-email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          toEmail: toEmail.trim(),
          subject: finalSubject,
          bodyHtml: finalHtml,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to send email.');
        return;
      }
      await reloadStatus();
      onSent({ toEmail: toEmail.trim(), subject: finalSubject });
    } finally {
      setSending(false);
    }
  };

  const handleSaveSender = async (reloadStatus: () => Promise<void>) => {
    if (!senderInput.trim()) return;
    setSavingSender(true);
    try {
      const res = await fetch('/api/addon/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderEmail: senderInput.trim() }),
      });
      if (res.ok) {
        setSenderInput('');
        await reloadStatus();
      }
    } finally {
      setSavingSender(false);
    }
  };

  return (
    <div
      className="modal-overlay item-dialog-overlay sheet-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card item-dialog" style={{ maxWidth: 680 }} role="dialog" aria-modal="true" aria-label="AI Email">
        <div className="modal-header">
          <div>
            <h3>AI Emailer — {lead.name}</h3>
            <p className="modal-sub">Grounded strictly in lead requirements & matched inventory. Review before sending.</p>
          </div>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </div>
        <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
          <AddonGate featureTitle="AI Emailer">
            {({ status, reload }) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
                  <span>
                    AI Drafts: <strong>{status.usage.aiDraftsUsed} / {status.account.monthlyAiLimit}</strong> this month
                  </span>
                  <span>
                    Emails Sent: <strong>{status.usage.emailsSent} / {status.account.monthlyEmailLimit}</strong> · Today: <strong>{status.usage.todaySent} / {status.account.dailyEmailLimit}</strong>
                  </span>
                </div>

                {!status.account.senderVerified && (
                  <div className="email-inline-bar">
                    <input
                      type="email"
                      value={senderInput}
                      onChange={(e) => setSenderInput(e.target.value)}
                      placeholder="Set verified sender email (e.g. you@yourdomain.com)"
                    />
                    <button
                      type="button"
                      className="btn-primary-desktop"
                      style={{ height: 32, padding: '0 12px' }}
                      disabled={savingSender}
                      onClick={() => handleSaveSender(reload)}
                    >
                      {savingSender ? 'Saving...' : 'Verify Sender'}
                    </button>
                  </div>
                )}

                <div className="form-row-2">
                  <div className="form-group">
                    <label>Recipient (Test / Buyer Email)</label>
                    <input type="email" value={toEmail} onChange={(e) => setToEmail(e.target.value)} placeholder="name@example.com" />
                  </div>
                  <div className="form-group">
                    <label>Purpose</label>
                    <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                      <option value="Property Match">Property Match</option>
                      <option value="Initial Outreach">Initial Outreach</option>
                      <option value="Site Visit Invite">Site Visit Invite</option>
                      <option value="Follow-up">Follow-up</option>
                    </select>
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label>Tone</label>
                    <select value={tone} onChange={(e) => setTone(e.target.value)}>
                      <option value="Professional">Professional</option>
                      <option value="Warm & Friendly">Warm & Friendly</option>
                      <option value="Concise Executive">Concise Executive</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Length</label>
                    <select value={length} onChange={(e) => setLength(e.target.value)}>
                      <option value="Short">Short</option>
                      <option value="Medium">Medium</option>
                      <option value="Detailed">Detailed</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-secondary-desktop"
                    onClick={() => handleGenerate(reload)}
                    disabled={generating}
                  >
                    <Icon name={subject ? 'refresh' : 'sparkles'} size={14} />
                    {generating ? 'Drafting...' : subject ? 'Regenerate Draft' : 'Generate AI Draft'}
                  </button>
                  <span style={{ fontSize: 12, color: '#64748B' }}>
                    Sender: {status.account.senderVerified ? `${status.account.senderName} <${status.account.senderEmail}>` : 'Not set'}
                  </span>
                </div>

                <EmailEditor
                  subject={subject}
                  bodyHtml={bodyHtml}
                  attachments={attachments}
                  onChangeSubject={setSubject}
                  onChangeBodyHtml={setBodyHtml}
                  onChangeAttachments={setAttachments}
                  previewContext={previewCtx}
                />

                {errorMsg && <p className="addon-error-text">{errorMsg}</p>}

                <div className="modal-footer" style={{ padding: '10px 0 0', borderTop: '1px solid #E2E8F0' }}>
                  <button type="button" className="btn-secondary-desktop" onClick={onClose}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-primary-desktop"
                    disabled={sending || !subject.trim() || !bodyHtml.trim() || !toEmail.trim()}
                    onClick={() => handleSend(status, reload)}
                  >
                    <Icon name="send" size={14} />
                    {sending ? 'Sending...' : 'Approve & Send Email'}
                  </button>
                </div>
              </div>
            )}
          </AddonGate>
        </div>
      </div>
    </div>
  );
}
