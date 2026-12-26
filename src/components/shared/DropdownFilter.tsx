'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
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
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selected];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };

  const pick = (index: number) => {
    onChange(options[index].value);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        show();
      }
      return;
    }
    const last = options.length - 1;
    const move: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (e.key in move) {
      e.preventDefault();
      setActive(move[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape') {
      // Close the list only, not the dialog around it.
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className={`dd-filter ${compact ? 'dd-compact' : ''}`}>
      <button
        type="button"
        role="combobox"
        className={`dd-trigger ${value ? 'has-value' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={`${ariaLabel}: ${current?.label || 'All'}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <Icon name={iconName} size={15} />
        <span className="dd-label">{current?.label || 'All'}</span>
        <Icon name="chevronDown" size={13} stroke={2.5} />
      </button>
      <ul ref={listRef} id={listId} className="dd-list" role="listbox" aria-label={ariaLabel} hidden={!open}>
        {options.map((opt, index) => (
          <li
            key={opt.value}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={opt.value === value}
            className={`${opt.value === value ? 'selected' : ''} ${index === active ? 'is-active' : ''}`}
            onPointerMove={() => setActive(index)}
            onClick={() => pick(index)}
          >
            <span>{opt.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
