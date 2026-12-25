'use client';

import React, { useEffect } from 'react';
import { Icon } from '@/lib/icons';

export function ConfirmDialog({
  open,
  title,
  text,
  confirm = 'Confirm',
  cancel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text: string;
  confirm?: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-overlay item-dialog-overlay sheet-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal-card item-dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onCancel}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </div>
        <div className="modal-body">
          <p className="confirm-text">{text}</p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn-secondary-desktop" onClick={onCancel}>
            {cancel}
          </button>
          <button type="button" className={`btn-primary-desktop ${danger ? 'btn-danger-desktop' : ''}`} onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
