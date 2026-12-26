'use client';

import React from 'react';
import { Modal } from './Modal';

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
  return (
    <Modal
      open={open}
      title={title}
      role="alertdialog"
      width={440}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn-secondary-desktop" onClick={onCancel}>
            {cancel}
          </button>
          <button type="button" className={`btn-primary-desktop ${danger ? 'btn-danger' : ''}`} onClick={onConfirm}>
            {confirm}
          </button>
        </>
      }
    >
      <p className="confirm-text">{text}</p>
    </Modal>
  );
}
