'use client';

import React, { useId } from 'react';
import { Icon } from '@/lib/icons';
import { useDialog } from './useDialog';

/** A centred dialog on desktop and a bottom sheet on phones. Escape, focus and backdrop press are handled here. */
export function Modal({
  open,
  title,
  role = 'dialog',
  width,
  footer,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  role?: 'dialog' | 'alertdialog';
  width?: number;
  footer?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useDialog(open, onClose);
  const titleId = useId();
  if (!open) return null;

  return (
    <div
      className="modal-overlay item-dialog-overlay open"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className="modal-card item-dialog" role={role} aria-modal="true" aria-labelledby={titleId} style={width ? { width, maxWidth: 'calc(100vw - 32px)' } : undefined}>
        <div className="modal-header">
          <h3 id={titleId}>{title}</h3>
          <button type="button" className="sheet-close-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2.5} />
          </button>
        </div>
        <div className="modal-body modal-stack">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
