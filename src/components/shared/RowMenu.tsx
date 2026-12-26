'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/lib/icons';

export interface RowMenuOption {
  key: string;
  label: string;
  icon: string;
  danger?: boolean;
}

export interface RowMenuTarget<T> {
  item: T;
  anchor: HTMLElement;
}

const GAP = 6;
const EDGE = 12;

/** The one actions menu for rows, cards and detail footers. It opens next to its button and stays inside the window. */
export function RowMenu({
  anchor,
  options,
  onSelect,
  onClose,
}: {
  anchor: HTMLElement;
  options: RowMenuOption[];
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const a = anchor.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = menu;
    const below = a.bottom + GAP + h <= window.innerHeight - EDGE;
    setPos({
      top: Math.max(EDGE, below ? a.bottom + GAP : a.top - GAP - h),
      left: Math.min(Math.max(EDGE, a.right - w), window.innerWidth - w - EDGE),
    });
  }, [anchor, options.length]);

  useEffect(() => {
    if (pos) ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
  }, [pos]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!ref.current?.contains(target) && !anchor.contains(target)) closeRef.current();
    };
    const close = () => closeRef.current();
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', close);
    // A scrolled list would leave the menu behind its row.
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [anchor]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
    if (e.key in move) {
      e.preventDefault();
      items[(move[e.key] + items.length) % items.length]?.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
      anchor.focus();
    }
  };

  return (
    <div
      ref={ref}
      role="menu"
      className={`row-floating-menu row-menu ${pos ? 'open' : ''}`}
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0 }}
      onKeyDown={onKeyDown}
    >
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={`dropdown-item-btn ${opt.danger ? 'item-remove' : ''}`}
          onClick={() => {
            anchor.focus({ preventScroll: true });
            onClose();
            onSelect(opt.key);
          }}
        >
          <Icon name={opt.icon} size={16} />
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}
