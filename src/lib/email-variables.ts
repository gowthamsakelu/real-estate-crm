export interface EmailVariableContext {
  name?: string | null;
  project?: string | null;
  price?: string | null;
  location?: string | null;
  configuration?: string | null;
  advisor?: string | null;
}

export interface EmailAttachmentMeta {
  id: string;
  name: string;
  sizeLabel: string;
  url?: string;
}

export const EMAIL_VARIABLES: { key: keyof EmailVariableContext; token: string; label: string; fallback: string }[] = [
  { key: 'name', token: '{name}', label: 'Lead Name', fallback: 'there' },
  { key: 'project', token: '{project}', label: 'Project Name', fallback: 'our shortlisted project' },
  { key: 'price', token: '{price}', label: 'Price / Budget', fallback: 'your budget range' },
  { key: 'location', token: '{location}', label: 'Location', fallback: 'your preferred location' },
  { key: 'configuration', token: '{configuration}', label: 'Configuration', fallback: 'your preferred configuration' },
  { key: 'advisor', token: '{advisor}', label: 'Advisor Name', fallback: 'Estate Advisory Team' },
];

export function renderTemplateWithFallbacks(template: string, ctx: EmailVariableContext): string {
  if (!template) return '';
  let out = template;
  for (const v of EMAIL_VARIABLES) {
    const raw = ctx[v.key];
    const value = raw && String(raw).trim() ? String(raw).trim() : v.fallback;
    out = out.split(v.token).join(value);
  }
  return out;
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
