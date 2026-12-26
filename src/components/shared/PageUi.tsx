'use client';

import React from 'react';
import { Icon } from '@/lib/icons';
import { formatDisplayDate, type JourneyStep } from '@/lib/lead-store';

const PILLS: Record<string, string> = {
  active: 'status-paid',
  published: 'status-paid',
  paid: 'status-paid',
  converted: 'status-paid',
  on: 'status-paid',
  draft: 'status-draft',
  inactive: 'status-draft',
  spam: 'status-draft',
  off: 'status-draft',
  scheduled: 'status-inq-new',
  new: 'status-inq-new',
  pending: 'status-pending',
  'part-paid': 'status-part-paid',
  ongoing: 'status-inq-ongoing',
  warm: 'status-inq-warm',
  hot: 'status-inq-hot',
};

export function Pill({ kind, label }: { kind: string; label: string }) {
  return (
    <span className={`status-pill ${PILLS[kind] || 'status-draft'}`}>
      <span className="dot" />
      {label}
    </span>
  );
}

export function StatRow({ cards }: { cards: { icon: string; label: string; value: string; tone?: 'blue' | 'green' | 'purple' | 'amber' }[] }) {
  return (
    <div className="sp-stats">
      {cards.map((c) => (
        <div key={c.label} className="sp-stat">
          <span className={`sp-stat-ico tone-${c.tone || 'blue'}`}>
            <Icon name={c.icon} size={18} />
          </span>
          <div className="sp-stat-text">
            <span className="sp-stat-label">{c.label}</span>
            <b className="sp-stat-value">{c.value}</b>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailCard({ icon, title, right, children }: { icon: string; title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="details-section-card">
      <div className="details-section-header">
        <div className="section-header-left">
          <div className="section-icon-circle blue-circle">
            <Icon name={icon} size={16} />
          </div>
          <h3>{title}</h3>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function DetailGrid({ pairs }: { pairs: [string, string | number | null | undefined][] }) {
  const valid = pairs.filter(([, v]) => v !== '' && v != null);
  if (!valid.length) return null;
  return (
    <dl className="sp-grid2">
      {valid.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v === '' || v == null ? '—' : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OverviewCard({ text, title = 'Overview' }: { text?: string; title?: string }) {
  const paras = String(text || '')
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!paras.length) return null;
  return (
    <section className="short-details-card">
      <div className="short-details-header">
        <Icon name="info" size={15} />
        <span>{title}</span>
      </div>
      <div className="ov-text">
        {paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </section>
  );
}

export function HighlightsCard({ items = [], title = 'Highlights' }: { items?: string[]; title?: string }) {
  const rows = items.filter(Boolean);
  if (!rows.length) return null;
  return (
    <section className="details-section-card">
      <div className="details-section-header">
        <div className="section-header-left">
          <div className="section-icon-circle blue-circle">
            <Icon name="star" size={16} />
          </div>
          <h3>{title}</h3>
        </div>
      </div>
      <ul className="ie-list cols">
        {rows.map((t, i) => (
          <li key={i}>
            <span className="ie-ico check">
              <Icon name="check" size={12} stroke={3} />
            </span>
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const META_ICONS: Record<string, string> = { people: 'user', time: 'clock', date: 'calendar', place: 'pin', money: 'chart', bed: 'bed', car: 'car' };

export function DetailHeader({
  avatar,
  title,
  pill,
  subtitle,
  chips = [],
  onClose,
}: {
  avatar: React.ReactNode;
  title: string;
  pill?: React.ReactNode;
  subtitle?: string;
  chips?: { icon?: string; text: string }[];
  onClose?: () => void;
}) {
  const validChips = chips.filter((c) => c && c.text);
  return (
    <div className="sheet-customer-header">
      <div className="customer-avatar-badge">{avatar}</div>
      <div className="customer-header-info">
        <div className="customer-title-row">
          <h2 className="customer-name-title">{title}</h2>
          {pill}
        </div>
        {subtitle && <p className="customer-trip-subtitle">{subtitle}</p>}
        {validChips.length > 0 && (
          <div className="customer-meta-chips">
            {validChips.map((c, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="meta-dot">•</span>}
                <span className="meta-chip">
                  <Icon name={META_ICONS[c.icon || 'clock'] || c.icon || 'clock'} size={14} />
                  {c.text}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
      {onClose && (
        <button type="button" className="sheet-close-btn mobile-sheet-close-pill sp-back" title="Close" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={14} stroke={2.5} />
        </button>
      )}
    </div>
  );
}

const STEP_ICON: Record<string, string> = { call: 'phone', whatsapp: 'whatsapp', email: 'mail', followup: 'calendar', cc: 'message', note: 'note' };

export function LeadJourney({ steps }: { steps: JourneyStep[] }) {
  if (!steps.length) {
    return (
      <div className="state-box state-box-compact">
        <div className="state-box-ico">
          <Icon name="clock" size={18} />
        </div>
        <h4>No follow-ups recorded</h4>
        <p>Log a call, note, or scheduled follow-up to track activity.</p>
      </div>
    );
  }
  return (
    <div className="journey-list">
      {steps.map((step, idx) => (
        <div className="journey-item" key={step._id || `${step.date}-${step.time}-${idx}`}>
          <div className="journey-time-col">
            <span className="journey-date">{formatDisplayDate(step.date)}</span>
            <span className="journey-time">{step.time}</span>
          </div>
          <div className="journey-track-col">
            <div className={`journey-dot-icon ${step.iconBg || 'icon-blue'}`}>
              <Icon name={STEP_ICON[step.type] || 'mail'} size={14} stroke={2.2} />
            </div>
            {idx < steps.length - 1 && <div className="journey-line" />}
          </div>
          <div className="journey-content-col">
            <h4 className="journey-title">{step.title}</h4>
            <p className="journey-desc">{step.desc}</p>
            <span className="journey-author">{step.author}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
