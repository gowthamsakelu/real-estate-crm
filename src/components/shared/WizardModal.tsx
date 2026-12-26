'use client';

import React, { useState } from 'react';
import { Icon } from '@/lib/icons';
import { shortDate, to12h, to24h } from '@/lib/format';
import { useDialog } from './useDialog';

export interface WizardField {
  key: string;
  type: 'text' | 'tel' | 'email' | 'number' | 'date' | 'time' | 'textarea' | 'select' | 'chips' | 'list';
  label: string;
  placeholder?: string;
  optional?: boolean;
  max?: number;
  rows?: number;
  half?: boolean;
  options?: (string | { value: string; label: string })[];
  addLabel?: string;
}

export interface WizardStep {
  label: string;
  title: string;
  sub: string;
  fields: WizardField[];
}

export function WizardModal<T extends Record<string, any>>({
  open,
  mode,
  noun,
  requiredKey,
  required = [],
  steps,
  initialValues,
  preview,
  onSave,
  onClose,
}: {
  open: boolean;
  mode: 'add' | 'edit';
  noun: string;
  requiredKey: string;
  required?: string[];
  steps: WizardStep[];
  initialValues: T;
  preview: (values: T) => { title: string; lines: string[] };
  onSave: (values: T, mode: 'add' | 'edit') => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [v, setV] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const dialogRef = useDialog(open, onClose);

  if (!open) return null;

  const allSteps = [
    ...steps,
    { label: 'Review', title: 'Review', sub: mode === 'edit' ? 'Check the changes, then save.' : 'Check what you filled in, then save.', fields: [], review: true },
  ];
  const last = allSteps.length - 1;
  const curStep = allSteps[step];
  const reqSet = new Set(required.length ? required : [requiredKey]);

  const setVal = (key: string, val: any) => {
    setV((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const validateFields = (fields: WizardField[]) => {
    const nextErrs: Record<string, string> = {};
    let firstMissing: string | null = null;
    for (const f of fields) {
      if (reqSet.has(f.key) && String(v[f.key] ?? '').trim() === '') {
        nextErrs[f.key] = `Enter the ${f.label.toLowerCase()}.`;
        if (!firstMissing) firstMissing = f.key;
      }
    }
    setErrors((prev) => ({ ...prev, ...nextErrs }));
    return firstMissing;
  };

  /** Saves when every required field is filled in, or opens the step with the first missing one. */
  const handleSave = () => {
    const missing = validateFields(steps.flatMap((s) => s.fields));
    if (missing) {
      const idx = steps.findIndex((s) => s.fields.some((f) => f.key === missing));
      if (idx >= 0) setStep(idx);
      return;
    }
    onSave(v, mode);
  };

  const handleNext = () => {
    if (step === last) return handleSave();
    const missing = validateFields(curStep.fields);
    if (missing) return;
    setStep((s) => s + 1);
  };

  const pv = preview(v);
  const heading = mode === 'edit' ? `Edit ${String(v[requiredKey] || noun).trim() || noun}` : `Add ${noun}`;

  const renderField = (f: WizardField) => {
    const err = errors[f.key];
    const isReq = reqSet.has(f.key);

    if (f.type === 'chips') {
      const opts = (f.options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
      return (
        <div key={f.key} className="fu-field">
          <span className="field-label" id={`wz-${f.key}-label`}>
            {f.label}
          </span>
          <div className="bld-chips" role="group" aria-labelledby={`wz-${f.key}-label`}>
            {opts.map((o) => {
              const on = v[f.key] === o.value;
              return (
                <button key={o.value} type="button" aria-pressed={on} className={`bld-chip ${on ? 'is-on' : ''}`} onClick={() => setVal(f.key, o.value)}>
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (f.type === 'select') {
      const opts = (f.options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
      return (
        <div key={f.key} className="fu-field">
          <label htmlFor={`wz-${f.key}`}>{f.label}</label>
          <div className="bld-input field-select">
            <select id={`wz-${f.key}`} value={v[f.key] ?? ''} onChange={(e) => setVal(f.key, e.target.value)}>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" size={14} stroke={2.4} />
          </div>
        </div>
      );
    }

    if (f.type === 'textarea') {
      return (
        <div key={f.key} className="fu-field">
          <label htmlFor={`wz-${f.key}`}>{f.label}</label>
          <div className="fu-textarea">
            <textarea
              id={`wz-${f.key}`}
              rows={f.rows || 4}
              maxLength={f.max || 1500}
              placeholder={f.placeholder}
              value={v[f.key] ?? ''}
              onChange={(e) => setVal(f.key, e.target.value)}
            />
          </div>
        </div>
      );
    }

    if (f.type === 'list') {
      const arr: string[] = Array.isArray(v[f.key]) ? v[f.key] : [];
      return (
        <div key={f.key} className="fu-field">
          <span className="field-label">{f.label}</span>
          <div className="wf-list">
            {arr.map((item, idx) => (
              <div key={idx} className="wf-row">
                <div className="bld-input">
                  <input
                    type="text"
                    aria-label={`${f.label} ${idx + 1}`}
                    value={item}
                    placeholder={f.placeholder}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = e.target.value;
                      setVal(f.key, next);
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="card-circle-action-btn row-remove"
                  aria-label={`Remove ${item || `${f.label} ${idx + 1}`}`}
                  onClick={() => setVal(f.key, arr.filter((_, i) => i !== idx))}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
            <button type="button" className="bld-link" onClick={() => setVal(f.key, [...arr, ''])}>
              <Icon name="plus" size={15} />
              <span>{f.addLabel || 'Add item'}</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div key={f.key} className="fu-field">
        <label htmlFor={`wz-${f.key}`}>
          {f.label}
          {!isReq && <span className="bld-optional"> (optional)</span>}
        </label>
        <div className="bld-input">
          <input
            id={`wz-${f.key}`}
            type={f.type}
            maxLength={f.type === 'date' || f.type === 'time' ? undefined : f.max || 120}
            placeholder={f.placeholder}
            /* Times are stored as "11:00 AM". The browser's time field works with "11:00". */
            value={f.type === 'time' ? to24h(v[f.key]) : v[f.key] ?? ''}
            aria-required={isReq}
            aria-invalid={!!err}
            aria-describedby={err ? `wz-${f.key}-error` : undefined}
            onChange={(e) => setVal(f.key, f.type === 'time' ? to12h(e.target.value) : e.target.value)}
          />
        </div>
        {err && (
          <p className="fu-error" role="alert" id={`wz-${f.key}-error`}>
            {err}
          </p>
        )}
      </div>
    );
  };

  // Pair consecutive `half: true` fields into `.wiz-row` (2 columns on desktop, 1 on mobile).
  const renderFieldsGrouped = (fields: WizardField[]) => {
    const nodes: React.ReactNode[] = [];
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (f.half && fields[i + 1]?.half) {
        nodes.push(
          <div key={`row-${f.key}`} className="wiz-row">
            {renderField(f)}
            {renderField(fields[i + 1])}
          </div>
        );
        i++;
      } else {
        nodes.push(renderField(f));
      }
    }
    return nodes;
  };

  return (
    <div
      className="asg-overlay open"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="asg-sheet wiz-sheet" role="dialog" aria-modal="true" aria-label={heading}>
        <div className="filter-handle" aria-hidden="true" />
        <header className="asg-header wiz-header">
          <div className="wiz-title">
            <h3 tabIndex={-1}>{heading}</h3>
            <p className="wiz-sub">{mode === 'edit' ? 'Change what you need. Required fields must stay filled in.' : 'Fill in the required fields to save.'}</p>
          </div>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </header>

        <div className="wiz-progress">
          <p className="wiz-mstep">
            Step {step + 1} of {allSteps.length}: {curStep.label}
          </p>
          <div className="wiz-seg" aria-hidden="true">
            {allSteps.map((_, i) => (
              <i key={i} className={i <= step ? 'on' : ''} />
            ))}
          </div>
        </div>

        <div className="wiz-main">
          <nav className="wiz-rail" aria-label="Steps">
            {allSteps.map((s, i) => (
              <button
                key={s.label}
                type="button"
                className={`wiz-step ${i === step ? 'is-current' : ''} ${mode === 'add' && i < step ? 'is-done' : ''}`}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
              >
                <span className="bld-step-dot">{mode === 'add' && i < step ? <Icon name="check" size={14} stroke={3} /> : i + 1}</span>
                <span className="wiz-step-label">{s.label}</span>
              </button>
            ))}
            <div className="wiz-preview" aria-live="off">
              <small>Preview</small>
              <b>{pv.title}</b>
              {pv.lines.filter(Boolean).map((l, i) => (
                <span key={i}>{l}</span>
              ))}
            </div>
          </nav>

          <div className="wiz-pane">
            <div className="wiz-body">
              <div className="wiz-step-pane">
                <h4 className="wiz-h">{curStep.title}</h4>
                <p className="wiz-help">{curStep.sub}</p>
                {'review' in curStep && curStep.review ? (
                  <div className="wf-review">
                    {steps.map((s, stepIndex) => (
                      <section key={s.label} className="wf-review-card">
                        <header>
                          <h5>{s.label}</h5>
                          <button type="button" className="bld-link" onClick={() => setStep(stepIndex)}>
                            Change
                          </button>
                        </header>
                        <dl className="sp-grid2">
                          {s.fields.map((f) => {
                            const raw = v[f.key];
                            const text = Array.isArray(raw) ? raw.filter(Boolean).join(', ') : String(raw ?? '').trim();
                            const option = f.options?.find((o) => typeof o !== 'string' && o.value === text);
                            const val = option && typeof option !== 'string' ? option.label : f.type === 'date' && text ? shortDate(text) : text;
                            return (
                              <div key={f.key}>
                                <dt>{f.label}</dt>
                                <dd className={val ? undefined : 'is-blank'}>{val || 'Not filled in'}</dd>
                              </div>
                            );
                          })}
                        </dl>
                      </section>
                    ))}
                  </div>
                ) : (
                  renderFieldsGrouped(curStep.fields)
                )}
              </div>
            </div>
            <footer className="fu-footer wiz-footer">
              <span className="wiz-spacer" />
              {step > 0 && (
                <button type="button" className="btn-secondary-desktop" onClick={() => setStep((s) => s - 1)}>
                  Back
                </button>
              )}
              {mode === 'edit' && step < last && (
                <button type="button" className="btn-secondary-desktop" onClick={handleSave}>
                  Save changes
                </button>
              )}
              <button type="button" className="btn-primary-desktop" onClick={handleNext}>
                {step === last ? (mode === 'edit' ? 'Save changes' : `Save ${noun}`) : 'Next'}
              </button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
