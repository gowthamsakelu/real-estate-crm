'use client';

import React, { useState } from 'react';
import { Icon } from '@/lib/icons';
import { isoDate, shortDate, to12h } from '@/lib/format';
import { DropdownFilter } from './DropdownFilter';
import { useDialog } from './useDialog';

const OUTCOMES = ['Connected', 'No answer', 'Busy', 'Call back later', 'Wrong number'];
const MAX = 500;

const pad = (n: number) => String(n).padStart(2, '0');

export function FollowUpModal({
  open,
  subjectName,
  subjectSub,
  onSubmit,
  onClose,
}: {
  open: boolean;
  subjectName: string;
  subjectSub: string;
  onSubmit: (entry: { type: 'follow_up' | 'called' | 'cc'; date: string; time: string; comment: string; outcome: string | null }) => void;
  onClose: () => void;
}) {
  const now = new Date();
  let when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0);
  if (when.getDate() !== now.getDate()) when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0);

  const [type, setType] = useState<'follow_up' | 'called' | 'cc'>('follow_up');
  const [outcome, setOutcome] = useState(OUTCOMES[0]);
  const [date, setDate] = useState(isoDate(when));
  const [time, setTime] = useState(`${pad(when.getHours())}:00`);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const dialogRef = useDialog(open, onClose);

  if (!open) return null;

  const handleSave = () => {
    if (!date || !time) {
      setError(!date ? 'Pick a follow-up date.' : 'Pick a follow-up time.');
      return;
    }
    setError('');
    onSubmit({ type, date, time, comment: comment.trim(), outcome: type === 'called' ? outcome : null });
    onClose();
  };

  return (
    <div
      className="fu-overlay asg-overlay open"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="fu-card asg-sheet" role="dialog" aria-modal="true" aria-labelledby="fu-title">
        <div className="filter-handle" aria-hidden="true" />
        <header className="fu-header">
          <div className="fu-title-col">
            <h3 id="fu-title">Log or schedule a follow-up</h3>
            <p className="fu-sub">
              {[subjectName, subjectSub].filter(Boolean).join(', ')}
            </p>
          </div>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </header>
        <div className="fu-body">
          <div className="fu-toggle" role="radiogroup" aria-label="Entry type">
            {([
              ['follow_up', 'Follow-up'],
              ['called', 'Called'],
              ['cc', 'CC'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={type === key}
                className={type === key ? 'active' : ''}
                onClick={() => setType(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {type === 'called' && (
            <div className="fu-field">
              <span className="field-label">Call outcome</span>
              <div className="fu-outcome">
                <DropdownFilter
                  options={OUTCOMES.map((o) => ({ value: o, label: o }))}
                  value={outcome}
                  onChange={setOutcome}
                  ariaLabel="Call outcome"
                  iconName="phone"
                />
              </div>
            </div>
          )}

          <div className="fu-row">
            <div className="fu-field">
              <label htmlFor="fu-date">{type === 'follow_up' ? 'Follow-up date' : 'Date'}</label>
              <div className="fu-picker">
                <span className="fu-picker-text">{date ? shortDate(date) : 'Select date'}</span>
                <Icon name="calendar" size={16} />
                <input id="fu-date" type="date" value={date} min={type === 'follow_up' ? isoDate(now) : undefined} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="fu-field">
              <label htmlFor="fu-time">Time</label>
              <div className="fu-picker">
                <span className="fu-picker-text">{time ? to12h(time) : 'Select time'}</span>
                <Icon name="clock" size={16} />
                <input id="fu-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="fu-field">
            <label htmlFor="fu-comment">Comment</label>
            <div className="fu-textarea">
              <textarea
                id="fu-comment"
                rows={4}
                maxLength={MAX}
                placeholder="Add a note for this follow-up..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <span className="fu-count" aria-live="polite">
                {comment.length}/{MAX}
              </span>
            </div>
          </div>
          {error && (
            <p className="fu-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <footer className="fu-footer">
          <button type="button" className="btn-primary-desktop fu-save" onClick={handleSave}>
            {type === 'follow_up' ? 'Schedule follow-up' : 'Save entry'}
          </button>
        </footer>
      </div>
    </div>
  );
}
