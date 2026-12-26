'use client';

import React from 'react';
import Link from 'next/link';
import { PERIOD_LABEL, type PeriodKey } from '@/lib/metrics';

/** The time range buttons at the top of Dashboard and Reports. */
export function PeriodFilter({ periods, value, onChange }: { periods: PeriodKey[]; value: PeriodKey; onChange: (period: PeriodKey) => void }) {
  return (
    <div className="period-filter" role="group" aria-label="Time range">
      {periods.map((key) => (
        <button key={key} type="button" aria-pressed={value === key} className={`period-btn ${value === key ? 'active' : ''}`} onClick={() => onChange(key)}>
          {PERIOD_LABEL[key]}
        </button>
      ))}
    </div>
  );
}

export interface BarRow {
  key: string;
  label: string;
  count: number;
  /** Shown before the count, for example the value of the deals in this stage. */
  value?: string;
  href: string;
}

/** Counts by stage or type. Each row links to the records it counts, and the bar shows its share of the total. */
export function BarList({ rows }: { rows: BarRow[] }) {
  const total = Math.max(1, rows.reduce((n, r) => n + r.count, 0));
  return (
    <ul className="bar-list">
      {rows.map((r) => (
        <li key={r.key}>
          <Link href={r.href}>
            <span className="bar-label">{r.label}</span>
            {r.value && <span className="bar-value">{r.value}</span>}
            <span className="bar-count">{r.count}</span>
            <span className="bar-track" aria-hidden="true">
              <span style={{ transform: `scaleX(${r.count / total})` }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A table of figures. The first column names the row and the others are right-aligned numbers. */
export function FigureTable({ caption, columns, rows, empty }: { caption: string; columns: string[]; rows: { name: string; cells: (string | number)[] }[]; empty: string }) {
  if (!rows.length) return <p className="sp-none">{empty}</p>;
  return (
    <div className="dash-table-scroll">
      <table className="dash-table figure-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              {r.cells.map((cell, i) => (
                <td key={columns[i + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
