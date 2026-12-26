'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/lib/icons';
import {
  EMAIL_VARIABLES,
  renderTemplateWithFallbacks,
  type EmailAttachmentMeta,
  type EmailVariableContext,
} from '@/lib/email-variables';

export interface SavedEmailTemplate {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
}

/** One field with Save and Cancel. It is not a form, because the editor can sit inside one. */
function InlineField({
  label,
  placeholder,
  value,
  busy = false,
  submitLabel,
  onChange,
  onSubmit,
  onCancel,
}: {
  label: string;
  placeholder: string;
  value: string;
  busy?: boolean;
  submitLabel: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="email-inline-bar">
      <input
        type="text"
        autoFocus
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      <button type="button" className="email-mini-btn is-active" disabled={busy || !value.trim()} onClick={onSubmit}>
        {submitLabel}
      </button>
      <button type="button" className="email-mini-btn" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

export function EmailEditor({
  subject,
  bodyHtml,
  attachments = [],
  onChangeSubject,
  onChangeBodyHtml,
  onChangeAttachments,
  previewContext,
  showVariables = true,
  showTemplates = true,
}: {
  subject: string;
  bodyHtml: string;
  attachments?: EmailAttachmentMeta[];
  onChangeSubject: (val: string) => void;
  onChangeBodyHtml: (val: string) => void;
  onChangeAttachments?: (files: EmailAttachmentMeta[]) => void;
  previewContext?: EmailVariableContext;
  showVariables?: boolean;
  showTemplates?: boolean;
}) {
  const subjectId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [templates, setTemplates] = useState<SavedEmailTemplate[]>([]);
  const [linkPromptOpen, setLinkPromptOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplBusy, setTplBusy] = useState(false);

  useEffect(() => {
    if (!showTemplates) return;
    fetch('/api/email/templates', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.templates) setTemplates(d.templates);
      })
      .catch(() => {});
  }, [showTemplates]);

  useEffect(() => {
    if (!previewMode && editorRef.current && editorRef.current.innerHTML !== bodyHtml) {
      editorRef.current.innerHTML = bodyHtml;
    }
  }, [bodyHtml, previewMode]);

  const exec = (cmd: string, value?: string) => {
    if (previewMode) return;
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) onChangeBodyHtml(editorRef.current.innerHTML);
  };

  const insertToken = (token: string) => {
    if (previewMode) {
      setPreviewMode(false);
      setTimeout(() => exec('insertText', token), 0);
      return;
    }
    exec('insertText', token);
  };

  const handleApplyLink = () => {
    const clean = linkUrl.trim();
    if (clean) {
      const safe = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
      exec('createLink', safe);
    }
    setLinkUrl('');
    setLinkPromptOpen(false);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !onChangeAttachments) return;
    const mapped: EmailAttachmentMeta[] = files.map((f) => ({
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: f.name,
      sizeLabel: f.size > 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`,
    }));
    onChangeAttachments([...attachments, ...mapped]);
    e.target.value = '';
  };

  const handleSaveTemplate = async () => {
    if (!tplName.trim() || !subject.trim()) return;
    setTplBusy(true);
    try {
      const res = await fetch('/api/email/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tplName.trim(), subject, bodyHtml }),
      });
      if (res.ok) {
        const d = await res.json();
        setTemplates((prev) => [d.template, ...prev.filter((t) => t.id !== d.template.id)]);
        setTplName('');
        setSaveTplOpen(false);
      }
    } finally {
      setTplBusy(false);
    }
  };

  const renderedSubject = renderTemplateWithFallbacks(subject, previewContext || {});
  const renderedBody = renderTemplateWithFallbacks(bodyHtml, previewContext || {});

  return (
    <div className="email-editor-wrap">
      <div className="form-group">
        <div className="email-subject-head">
          <label htmlFor={subjectId}>Subject</label>
          {showTemplates && (
            <div className="email-tpl-controls">
              {templates.length > 0 && (
                <select
                  aria-label="Load template"
                  className="email-tpl-select"
                  value=""
                  onChange={(e) => {
                    const hit = templates.find((t) => t.id === e.target.value);
                    if (hit) {
                      onChangeSubject(hit.subject);
                      onChangeBodyHtml(hit.bodyHtml);
                    }
                  }}
                >
                  <option value="">Insert template...</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="email-mini-btn"
                onClick={() => setSaveTplOpen((v) => !v)}
              >
                Save template
              </button>
            </div>
          )}
        </div>
        <input
          id={subjectId}
          type="text"
          value={previewMode ? renderedSubject : subject}
          readOnly={previewMode}
          onChange={(e) => onChangeSubject(e.target.value)}
          placeholder="Subject. You can use {name}, {project} or {price}"
        />
      </div>

      {saveTplOpen && (
        <InlineField
          label="Template name"
          placeholder="Template name, e.g. Post-visit follow-up"
          value={tplName}
          busy={tplBusy || !subject.trim()}
          submitLabel={tplBusy ? 'Saving...' : 'Save'}
          onChange={setTplName}
          onSubmit={handleSaveTemplate}
          onCancel={() => setSaveTplOpen(false)}
        />
      )}

      <div className="email-box">
      <div className="email-toolbar" role="toolbar" aria-label="Email formatting">
        <div className="email-toolbar-group">
          <button type="button" className="email-tool-btn" title="Bold" aria-label="Bold" onClick={() => exec('bold')} disabled={previewMode}>
            <Icon name="bold" size={14} />
          </button>
          <button type="button" className="email-tool-btn" title="Italic" aria-label="Italic" onClick={() => exec('italic')} disabled={previewMode}>
            <Icon name="italic" size={14} />
          </button>
          <button type="button" className="email-tool-btn" title="Bulleted list" aria-label="Bulleted list" onClick={() => exec('insertUnorderedList')} disabled={previewMode}>
            <Icon name="list" size={14} />
          </button>
          <button
            type="button"
            className="email-tool-btn"
            title="Insert link"
            aria-label="Insert link"
            aria-expanded={linkPromptOpen}
            onClick={() => setLinkPromptOpen((v) => !v)}
            disabled={previewMode}
          >
            <Icon name="link" size={14} />
          </button>
          {onChangeAttachments && (
            <>
              <button
                type="button"
                className="email-tool-btn"
                title="Attach a file"
                aria-label="Attach a file"
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="paperclip" size={14} />
              </button>
              <input ref={fileInputRef} type="file" multiple hidden onChange={handleFilePick} />
            </>
          )}
        </div>

        <button
          type="button"
          className={`email-mini-btn ${previewMode ? 'is-active' : ''}`}
          onClick={() => setPreviewMode((v) => !v)}
        >
          {previewMode ? 'Back to editing' : 'Preview'}
        </button>
      </div>

      {linkPromptOpen && (
        <InlineField
          label="Link address"
          placeholder="https://example.com/brochure"
          value={linkUrl}
          submitLabel="Add link"
          onChange={setLinkUrl}
          onSubmit={handleApplyLink}
          onCancel={() => setLinkPromptOpen(false)}
        />
      )}

      {showVariables && !previewMode && (
        <div className="email-var-row">
          <span className="email-var-label">Insert</span>
          {EMAIL_VARIABLES.map((v) => (
            <button
              key={v.key}
              type="button"
              className="email-var-chip"
              title={`Inserts ${v.token} (fallback: "${v.fallback}")`}
              onClick={() => insertToken(v.token)}
            >
              {v.token}
            </button>
          ))}
        </div>
      )}

      {previewMode ? (
        <div key="preview" className="email-preview-box">
          <p className="email-preview-meta">Preview with sample details filled in</p>
          <div className="email-preview-html" dangerouslySetInnerHTML={{ __html: renderedBody || '<p>No content yet.</p>' }} />
        </div>
      ) : (
        <div
          // The keys keep React from reusing this element, with its text, for the preview.
          key="edit"
          ref={editorRef}
          className="email-editable"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={(e) => onChangeBodyHtml(e.currentTarget.innerHTML)}
          aria-label="Email body"
        />
      )}
      </div>

      {attachments.length > 0 && (
        <div className="email-attach-list">
          {attachments.map((att) => (
            <span key={att.id} className="email-attach-chip">
              <Icon name="paperclip" size={12} />
              <span>{att.name}</span>
              <small>{att.sizeLabel}</small>
              {onChangeAttachments && (
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() => onChangeAttachments(attachments.filter((a) => a.id !== att.id))}
                >
                  <Icon name="close" size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
