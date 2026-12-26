'use client';

import React, { useMemo, useState } from 'react';
import { Icon } from '@/lib/icons';
import { TEAM_MEMBERS, CHANNEL_PARTNERS, CONTACTS_LIST, type AssigneePerson } from '@/lib/data';
import { initials } from '@/lib/lead-store';
import { useDialog } from './useDialog';

const TABS = ['Team Members', 'Channel Partners', 'Contacts'] as const;

export function AssignSheet({
  open,
  itemId,
  itemName,
  badge,
  onAssign,
  onClose,
}: {
  open: boolean;
  itemId: string;
  itemName: string;
  badge?: string;
  onAssign: (person: AssigneePerson, note: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Team Members');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(TEAM_MEMBERS[0].id);
  const [note, setNote] = useState('');

  const list = useMemo(() => {
    const src = tab === 'Team Members' ? TEAM_MEMBERS : tab === 'Channel Partners' ? CHANNEL_PARTNERS : CONTACTS_LIST;
    const needle = query.trim().toLowerCase();
    return needle ? src.filter((p) => `${p.name} ${p.sub}`.toLowerCase().includes(needle)) : src;
  }, [tab, query]);

  const dialogRef = useDialog(open, onClose);

  if (!open) return null;

  const selectedPerson = list.find((p) => p.id === selectedId) || list[0];

  const handleSubmit = () => {
    if (!selectedPerson) return;
    onAssign(selectedPerson, note.trim());
    const digits = selectedPerson.phone.replace(/\D+/g, '');
    if (digits) {
      const msg = encodeURIComponent(`Hi ${selectedPerson.name}, assigned lead ${itemId} (${itemName}) to you.${note.trim() ? ` Note: ${note.trim()}` : ''}`);
      window.open(`https://wa.me/${digits}?text=${msg}`, '_blank', 'noopener');
    }
    onClose();
  };

  return (
    <div
      className="asg-overlay open"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="asg-sheet" role="dialog" aria-modal="true" aria-labelledby="asg-title">
        <div className="filter-handle" aria-hidden="true" />
        <header className="asg-header">
          <h3 id="asg-title">Assign to</h3>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </header>

        <div className="asg-summary">
          <div className="row-avatar">{initials(itemName)}</div>
          <div className="asg-summary-info">
            <h4>{itemName}</h4>
            <p>{itemId}</p>
          </div>
          {badge && (
            <span className="status-pill status-inq-new">
              <span className="dot" />
              {badge}
            </span>
          )}
        </div>

        <div className="assign-tabs-row asg-tabs scroll-row" role="tablist">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              className={`assign-tab-btn ${t === tab ? 'active' : ''}`}
              onClick={() => {
                setTab(t);
                setQuery('');
              }}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="asg-search-row">
          <div className="vendor-search-input-box">
            <Icon name="search" size={16} />
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${tab.toLowerCase()}...`} aria-label="Search" />
          </div>
        </div>

        <div className="asg-scroll">
          <div className="vendor-list-scroll asg-list" role="radiogroup" aria-label="Assignee">
            {list.length ? (
              list.map((p) => {
                const on = selectedPerson?.id === p.id;
                return (
                  <label key={p.id} className={`vendor-item-card ${on ? 'selected' : ''}`}>
                    <input type="radio" name="assignee" className="visually-hidden" checked={on} onChange={() => setSelectedId(p.id)} />
                    <div className="vendor-item-left">
                      <div className={`custom-radio ${on ? 'checked' : ''}`}>{on && <Icon name="check" size={10} stroke={3} />}</div>
                      <div className="row-avatar asg-mini-avatar">{initials(p.name)}</div>
                      <div className="vendor-info">
                        <h4>{p.name}</h4>
                        <p>
                          {p.role}, {p.phone}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })
            ) : (
              <p className="asg-empty">No matches. Try another search.</p>
            )}
          </div>

          <div className="optional-note-box">
            <label className="optional-note-label" htmlFor="asg-note">
              Note (optional)
            </label>
            <input
              id="asg-note"
              type="text"
              className="optional-note-input"
              maxLength={200}
              placeholder="e.g. Confirm site visit timing and budget"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div className="assign-footer-actions asg-footer">
          <button type="button" className="btn-cancel-assign" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-whatsapp-assign" onClick={handleSubmit}>
            <Icon name="whatsapp" size={18} />
            <span>Assign and open WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
}
