'use client';

import React from 'react';
import Link from 'next/link';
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

/** Two or more pills beside a name. */
export function PillGroup({ children }: { children: React.ReactNode }) {
  return <span className="pill-group">{children}</span>;
}

/** The key figures of a record, in one strip. */
export function StatRow({ cards }: { cards: { label: string; value: string }[] }) {
  return (
    <dl className="stat-strip">
      {cards.map((c) => (
        <div key={c.label}>
          <dt>{c.label}</dt>
          <dd>{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DetailCard({
  icon,
  title,
  right,
  heading: Heading = 'h3',
  children,
}: {
  icon: string;
  title: string;
  right?: React.ReactNode;
  /** h2 on pages where the card sits directly under the page title. */
  heading?: 'h2' | 'h3';
  children: React.ReactNode;
}) {
  return (
    <section className="details-section-card">
      <div className="details-section-header">
        <div className="section-header-left">
          <div className="section-icon-circle blue-circle">
            <Icon name={icon} size={16} />
          </div>
          <Heading>{title}</Heading>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function EditButton({ what, onClick }: { what: string; onClick: () => void }) {
  return (
    <button type="button" className="btn-edit-action" aria-label={`Edit ${what}`} onClick={onClick}>
      <Icon name="edit" size={14} />
      Edit
    </button>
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
          <dd>{breakable(String(v))}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Lets a long email address wrap before the @ instead of in the middle of a word. */
function breakable(text: string) {
  const at = text.indexOf('@');
  if (at < 1) return text;
  return (
    <>
      {text.slice(0, at)}
      <wbr />
      {text.slice(at)}
    </>
  );
}

export interface RecordRow {
  id: string;
  /** An icon name, or up to two letters for a person. */
  icon?: string;
  letters?: string;
  title: string;
  sub?: React.ReactNode;
  note?: string;
  value?: string;
  right?: React.ReactNode;
  href?: string;
}

/** A list of related records inside a card. Rows with `href` are links. */
export function RecordList({ rows, empty }: { rows: RecordRow[]; empty: string }) {
  if (!rows.length) return <p className="sp-none">{empty}</p>;
  return (
    <ul className="record-list">
      {rows.map((r) => {
        const inner = (
          <>
            {(r.icon || r.letters) && (
              <span className="sp-tile sp-tile-sm" aria-hidden="true">
                {r.icon ? <Icon name={r.icon} size={18} /> : r.letters}
              </span>
            )}
            <span className="sp-linkrow-text">
              <b>{r.title}</b>
              {r.sub && <small>{r.sub}</small>}
              {r.note && <span className="record-note">{r.note}</span>}
            </span>
            {(r.value || r.right) && (
              <span className="sp-linkrow-right">
                {r.value && <b>{r.value}</b>}
                {r.right}
              </span>
            )}
          </>
        );
        return (
          <li key={r.id}>
            {r.href ? (
              <Link href={r.href} className="sp-linkrow record-link">
                {inner}
                <Icon name="chevronRight" size={16} className="record-chevron" />
              </Link>
            ) : (
              <div className="sp-linkrow">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function EmptyState({
  icon = 'info',
  title,
  text,
  compact = false,
  action,
}: {
  icon?: string;
  title: string;
  text: string;
  compact?: boolean;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className={`state-box ${compact ? 'state-box-compact' : ''}`}>
      <div className="state-box-ico">
        <Icon name={icon} size={20} />
      </div>
      <h4>{title}</h4>
      <p>{text}</p>
      {action && (
        <button type="button" className="btn-secondary-desktop" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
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

export function CheckList({ items, columns = false }: { items: string[]; columns?: boolean }) {
  return (
    <ul className={`ie-list ${columns ? 'cols' : ''}`}>
      {items.map((t, i) => (
        <li key={i}>
          <span className="ie-ico check">
            <Icon name="check" size={12} stroke={3} />
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function HighlightsCard({ items = [], title = 'Highlights', icon = 'star' }: { items?: string[]; title?: string; icon?: string }) {
  const rows = items.filter(Boolean);
  if (!rows.length) return null;
  return (
    <DetailCard icon={icon} title={title}>
      <CheckList items={rows} columns />
    </DetailCard>
  );
}

export function DetailHeader({
  avatar,
  title,
  pill,
  subtitle,
  chips = [],
  heading: Heading = 'h2',
  onClose,
}: {
  avatar: React.ReactNode;
  title: string;
  pill?: React.ReactNode;
  subtitle?: string;
  chips?: { icon: string; text: string }[];
  heading?: 'h1' | 'h2';
  onClose?: () => void;
}) {
  const validChips = chips.filter((c) => c.text);
  return (
    <div className="sheet-customer-header">
      <div className="customer-avatar-badge" aria-hidden="true">
        {avatar}
      </div>
      <div className="customer-header-info">
        <div className="customer-title-row">
          <Heading className="customer-name-title">{title}</Heading>
          {pill}
        </div>
        {subtitle && <p className="customer-trip-subtitle">{subtitle}</p>}
        {validChips.length > 0 && (
          <div className="customer-meta-chips">
            {validChips.map((c) => (
              <span key={`${c.icon}-${c.text}`} className="meta-chip">
                <Icon name={c.icon} size={14} />
                {c.text}
              </span>
            ))}
          </div>
        )}
      </div>
      {onClose && (
        <button type="button" className="sheet-close-btn mobile-sheet-close-pill" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={14} stroke={2.5} />
        </button>
      )}
    </div>
  );
}

const STEP_ICON: Record<string, string> = { call: 'phone', whatsapp: 'whatsapp', email: 'mail', followup: 'calendar', cc: 'message', note: 'note' };

export function LeadJourney({ steps }: { steps: JourneyStep[] }) {
  if (!steps.length) {
    return <EmptyState compact icon="clock" title="No activity yet" text="Calls, notes and follow-ups you log will appear here." />;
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
