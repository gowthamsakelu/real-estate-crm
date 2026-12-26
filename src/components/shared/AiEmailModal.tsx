'use client';

import React, { useEffect, useId, useState } from 'react';
import { Icon } from '@/lib/icons';
import { AddonGate, type AddonStatusPayload } from './AddonGate';
import { EmailEditor } from './EmailEditor';
import { Modal } from './Modal';
import { SenderSetup } from './SenderSetup';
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
  const fieldId = useId();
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
        setErrorMsg(data.error || 'The draft could not be written.');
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
      setErrorMsg('Add your sender email first.');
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
        setErrorMsg(data.error || 'The email could not be sent.');
        return;
      }
      await reloadStatus();
      onSent({ toEmail: toEmail.trim(), subject: finalSubject });
    } finally {
      setSending(false);
    }
  };

  const select = (label: string, value: string, onChange: (value: string) => void, options: string[]) => {
    const id = `${fieldId}-${label.toLowerCase()}`;
    return (
      <div className="form-group">
        <label htmlFor={id}>{label}</label>
        <span className="field-select">
          <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </span>
      </div>
    );
  };

  return (
    <Modal open title={`Email ${lead.name || 'lead'}`} width={680} onClose={onClose}>
      <AddonGate featureTitle="AI email">
        {({ status, reload }) => (
          <>
            {!status.account.senderVerified && <SenderSetup onSaved={reload} />}

            <div className="form-group">
              <label htmlFor={`${fieldId}-to`}>To</label>
              <input id={`${fieldId}-to`} type="email" value={toEmail} onChange={(e) => setToEmail(e.target.value)} placeholder="name@example.com" />
            </div>

            <div className="draft-options">
              {select('Purpose', purpose, setPurpose, ['Property Match', 'Initial Outreach', 'Site Visit Invite', 'Follow-up'])}
              {select('Tone', tone, setTone, ['Professional', 'Warm & Friendly', 'Concise Executive'])}
              {select('Length', length, setLength, ['Short', 'Medium', 'Detailed'])}
              <button type="button" className="btn-secondary-desktop" onClick={() => handleGenerate(reload)} disabled={generating}>
                {generating ? 'Writing...' : subject ? 'Write again' : 'Write a draft'}
              </button>
            </div>
            <p className="modal-lead">
              Drafts use this lead&rsquo;s requirements and matching properties. {status.usage.aiDraftsUsed} of {status.account.monthlyAiLimit} drafts used this month.
            </p>

            <EmailEditor
              subject={subject}
              bodyHtml={bodyHtml}
              attachments={attachments}
              onChangeSubject={setSubject}
              onChangeBodyHtml={setBodyHtml}
              onChangeAttachments={setAttachments}
              previewContext={previewCtx}
            />

            {errorMsg && (
              <p className="addon-error-text" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="email-send-row">
              <p className="modal-lead">
                {status.account.senderVerified ? `From ${status.account.senderEmail}. ` : ''}
                {status.usage.todaySent} of {status.account.dailyEmailLimit} emails sent today.
              </p>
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
                {sending ? 'Sending...' : 'Send email'}
              </button>
            </div>
          </>
        )}
      </AddonGate>
    </Modal>
  );
}
