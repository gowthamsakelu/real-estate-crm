'use client';

import React, { useEffect, useRef, useState } from 'react';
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

  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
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
      <div className="form-group" style={{ marginBottom: 10 }}>
        <div className="email-subject-head">
          <label>Subject</label>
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
          type="text"
          value={previewMode ? renderedSubject : subject}
          readOnly={previewMode}
          onChange={(e) => onChangeSubject(e.target.value)}
          placeholder="Subject line — supports {name}, {project}, {price}"
        />
      </div>

      {saveTplOpen && (
        <form onSubmit={handleSaveTemplate} className="email-inline-bar">
          <input
            type="text"
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder="Template name (e.g. Post-Visit Follow-up)"
            required
          />
          <button type="submit" className="btn-primary-desktop" disabled={tplBusy} style={{ height: 32, padding: '0 12px' }}>
            {tplBusy ? 'Saving...' : 'Save'}
          </button>
          <button type="button" className="btn-secondary-desktop" onClick={() => setSaveTplOpen(false)} style={{ height: 32, padding: '0 10px' }}>
            Cancel
          </button>
        </form>
      )}

      <div className="email-toolbar" role="toolbar" aria-label="Email formatting">
        <div className="email-toolbar-group">
          <button type="button" className="email-tool-btn" title="Bold" onClick={() => exec('bold')} disabled={previewMode}>
            <Icon name="bold" size={14} />
          </button>
          <button type="button" className="email-tool-btn" title="Italic" onClick={() => exec('italic')} disabled={previewMode}>
            <Icon name="italic" size={14} />
          </button>
          <button type="button" className="email-tool-btn" title="Bulleted List" onClick={() => exec('insertUnorderedList')} disabled={previewMode}>
            <Icon name="list" size={14} />
          </button>
          <button
            type="button"
            className="email-tool-btn"
            title="Insert Link"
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
                title="Attach Brochure / Document"
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="paperclip" size={14} />
              </button>
              <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={handleFilePick} />
            </>
          )}
        </div>

        <button
          type="button"
          className={`email-mini-btn ${previewMode ? 'is-active' : ''}`}
          onClick={() => setPreviewMode((v) => !v)}
        >
          {previewMode ? 'Back to Edit' : 'Preview'}
        </button>
      </div>

      {linkPromptOpen && (
        <form onSubmit={handleApplyLink} className="email-inline-bar">
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com/brochure"
            required
          />
          <button type="submit" className="btn-primary-desktop" style={{ height: 32, padding: '0 12px' }}>
            Add Link
          </button>
          <button type="button" className="btn-secondary-desktop" onClick={() => setLinkPromptOpen(false)} style={{ height: 32, padding: '0 10px' }}>
            Cancel
          </button>
        </form>
      )}

      {showVariables && !previewMode && (
        <div className="email-var-row">
          <span className="email-var-label">Variables:</span>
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
        <div className="email-preview-box">
          <div className="email-preview-meta">
            <span>Preview with fallbacks applied</span>
          </div>
          <div className="email-preview-html" dangerouslySetInnerHTML={{ __html: renderedBody || '<p>No content yet.</p>' }} />
        </div>
      ) : (
        <div
          ref={editorRef}
          className="email-editable"
          contentEditable
          suppressContentEditableWarning
          onInput={(e) => onChangeBodyHtml(e.currentTarget.innerHTML)}
          aria-label="Email body editor"
        />
      )}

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
