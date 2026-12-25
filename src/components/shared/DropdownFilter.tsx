'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@/lib/icons';

export interface DropdownOption {
  value: string;
  label: string;
}

export function DropdownFilter({
  options,
  value,
  onChange,
  ariaLabel = 'Filter',
  compact = false,
  iconName = 'filter',
}: {
  options: DropdownOption[];
  value: string;
  onChange: (val: string) => void;
  ariaLabel?: string;
  compact?: boolean;
  iconName?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={wrapRef} className={`dd-filter ${compact ? 'dd-compact' : ''}`}>
      <button
        type="button"
        className="dd-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}: ${current?.label || 'All'}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name={iconName} size={15} />
        <span className="dd-label">{current?.label || 'All'}</span>
        <Icon name="chevronDown" size={13} stroke={2.5} />
      </button>
      <ul className="dd-list" role="listbox" aria-label={ariaLabel} hidden={!open} style={open ? { position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 1300 } : undefined}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <li
              key={opt.value}
              role="option"
              tabIndex={-1}
              aria-selected={active}
              className={active ? 'selected' : ''}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              <span>{opt.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
