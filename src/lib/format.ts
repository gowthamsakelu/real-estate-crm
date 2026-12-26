const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "2026-12-24" becomes "24 Dec". The year is added only when it is not the current one. */
export function shortDate(iso?: string | null, now = new Date()): string {
  if (!iso) return 'No date';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso);
  if (isNaN(d.getTime())) return iso;
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** "14:30" becomes "02:30 PM". Text that already has AM or PM is returned as it is. */
export function to12h(value: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return value;
  const h = Number(m[1]);
  return `${pad(h % 12 || 12)}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "02:30 PM" becomes "14:30", the format time inputs need. */
export function to24h(value: string): string {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(value || '').trim());
  if (!m) return /^\d{1,2}:\d{2}$/.test(String(value || '')) ? value : '';
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${pad(h)}:${m[2]}`;
}

export const shortDateTime = (iso?: string | null, time?: string | null) => [shortDate(iso), time ? to12h(time) : ''].filter(Boolean).join(', ');
