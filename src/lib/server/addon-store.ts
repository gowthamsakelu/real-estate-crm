import fs from 'fs';
import path from 'path';
import type { EmailAttachmentMeta, EmailVariableContext } from '@/lib/email-variables';

export interface AccountAddon {
  accountId: string;
  email: string;
  addonEnabled: boolean;
  planTier: 'free' | 'pro';
  monthlyAiLimit: number;
  monthlyEmailLimit: number;
  dailyEmailLimit: number;
  senderName: string;
  senderEmail: string;
  senderVerified: boolean;
  updatedAt: string;
}

export interface UsageMonthly {
  accountId: string;
  monthKey: string;
  aiDraftsUsed: number;
  emailsSent: number;
}

export interface EmailTemplate {
  id: string;
  accountId: string;
  name: string;
  subject: string;
  bodyHtml: string;
  updatedAt: string;
}

export interface SequenceStep {
  id: string;
  sequenceId: string;
  stepOrder: number;
  delayDays: number;
  delayHours: number;
  subjectTpl: string;
  bodyHtmlTpl: string;
  attachments: EmailAttachmentMeta[];
}

export interface SequenceRecord {
  id: string;
  accountId: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft';
  dailyLimit: number;
  stopOnReply: boolean;
  stopOnSiteVisit: boolean;
  stopOnUnsubscribe: boolean;
  steps: SequenceStep[];
  createdAt: string;
  updatedAt: string;
}

export type EnrollmentStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'replied'
  | 'site_visit_booked'
  | 'unsubscribed'
  | 'bounced'
  | 'failed';

export interface SequenceEnrollment {
  id: string;
  accountId: string;
  sequenceId: string;
  leadId: string;
  leadName: string;
  leadEmail: string;
  leadContext: EmailVariableContext;
  status: EnrollmentStatus;
  currentStep: number;
  nextRunAt: string | null;
  retryCount: number;
  stoppedReason: string;
  enrolledAt: string;
  updatedAt: string;
}

export type EmailLogStatus = 'queued' | 'sent' | 'opened' | 'clicked' | 'replied' | 'bounced' | 'failed';

export interface EmailLog {
  id: string;
  accountId: string;
  leadId: string;
  sequenceId: string | null;
  stepId: string | null;
  enrollmentId: string | null;
  idempotencyKey: string;
  providerMessageId: string | null;
  toEmail: string;
  subject: string;
  status: EmailLogStatus;
  errorMessage: string;
  sentAt: string | null;
  openedAt: string | null;
  clickedAt: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface UnsubscribeRecord {
  accountId: string;
  email: string;
  unsubscribedAt: string;
}

interface LocalDb {
  accounts: Record<string, AccountAddon>;
  usage: Record<string, UsageMonthly>;
  templates: EmailTemplate[];
  sequences: SequenceRecord[];
  enrollments: SequenceEnrollment[];
  logs: EmailLog[];
  unsubscribes: UnsubscribeRecord[];
}

const DB_PATH = path.join(process.cwd(), '.data', 'addon-db.json');

const DEFAULT_TEMPLATES = (accountId: string): EmailTemplate[] => [
  {
    id: `tpl-${accountId}-1`,
    accountId,
    name: 'Project Brochure & Floor Plan',
    subject: '{project} — Floor plans & pricing for {name}',
    bodyHtml:
      '<p>Hi {name},</p><p>Thank you for sharing your interest in <strong>{configuration}</strong> options around <strong>{location}</strong> within {price}.</p><p>I have shared the brochure and unit availability for <strong>{project}</strong>. Would you like to schedule a quick call or site visit this week?</p><p>Warm regards,<br/>{advisor}</p>',
    updatedAt: new Date().toISOString(),
  },
  {
    id: `tpl-${accountId}-2`,
    accountId,
    name: 'Site Visit Follow-up',
    subject: 'Following up on your {project} shortlist',
    bodyHtml:
      '<p>Hi {name},</p><p>Hope you are doing well. Checking in to see if you had any questions about <strong>{project}</strong> in {location}.</p><ul><li>Preferred unit configuration: {configuration}</li><li>Target budget: {price}</li></ul><p>Reply to this email or let me know a good time to connect.</p><p>Best,<br/>{advisor}</p>',
    updatedAt: new Date().toISOString(),
  },
];

function ensureDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLocalDb(): LocalDb {
  ensureDir();
  if (!fs.existsSync(DB_PATH)) {
    const empty: LocalDb = {
      accounts: {},
      usage: {},
      templates: [],
      sequences: [],
      enrollments: [],
      logs: [],
      unsubscribes: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as LocalDb;
  } catch {
    return { accounts: {}, usage: {}, templates: [], sequences: [], enrollments: [], logs: [], unsubscribes: [] };
  }
}

function writeLocalDb(db: LocalDb) {
  ensureDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function supaFetch<T>(tablePath: string, init: RequestInit = {}): Promise<T> {
  const base = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${base}/rest/v1/${tablePath}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase error (${res.status}): ${errText}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export async function getOrCreateAccountAddon(accountId: string, email: string): Promise<AccountAddon> {
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(`account_addons?account_id=eq.${encodeURIComponent(accountId)}&limit=1`);
    if (rows.length) {
      const r = rows[0];
      return {
        accountId: r.account_id,
        email: r.email,
        addonEnabled: Boolean(r.addon_enabled),
        planTier: r.plan_tier === 'pro' ? 'pro' : 'free',
        monthlyAiLimit: Number(r.monthly_ai_limit ?? 100),
        monthlyEmailLimit: Number(r.monthly_email_limit ?? 1000),
        dailyEmailLimit: Number(r.daily_email_limit ?? 50),
        senderName: r.sender_name || 'Estate Admin',
        senderEmail: r.sender_email || '',
        senderVerified: Boolean(r.sender_verified),
        updatedAt: r.updated_at,
      };
    }
    const inserted = await supaFetch<any[]>('account_addons', {
      method: 'POST',
      body: JSON.stringify({
        account_id: accountId,
        email,
        addon_enabled: false,
        plan_tier: 'free',
        monthly_ai_limit: 100,
        monthly_email_limit: 1000,
        daily_email_limit: 50,
        sender_name: 'Estate Admin',
        sender_email: process.env.DEFAULT_SENDER_EMAIL || '',
        sender_verified: false,
      }),
    });
    const r = inserted[0];
    return {
      accountId: r.account_id,
      email: r.email,
      addonEnabled: Boolean(r.addon_enabled),
      planTier: r.plan_tier,
      monthlyAiLimit: Number(r.monthly_ai_limit),
      monthlyEmailLimit: Number(r.monthly_email_limit),
      dailyEmailLimit: Number(r.daily_email_limit),
      senderName: r.sender_name,
      senderEmail: r.sender_email,
      senderVerified: Boolean(r.sender_verified),
      updatedAt: r.updated_at,
    };
  }

  const db = readLocalDb();
  if (!db.accounts[accountId]) {
    db.accounts[accountId] = {
      accountId,
      email,
      addonEnabled: false,
      planTier: 'free',
      monthlyAiLimit: 100,
      monthlyEmailLimit: 1000,
      dailyEmailLimit: 50,
      senderName: process.env.DEFAULT_SENDER_NAME || 'Estate Admin',
      senderEmail: process.env.DEFAULT_SENDER_EMAIL || '',
      senderVerified: Boolean(process.env.DEFAULT_SENDER_EMAIL),
      updatedAt: new Date().toISOString(),
    };
    db.templates.push(...DEFAULT_TEMPLATES(accountId));
    writeLocalDb(db);
  }
  return db.accounts[accountId];
}

export async function updateAccountAddon(accountId: string, patch: Partial<AccountAddon>): Promise<AccountAddon | null> {
  if (isSupabaseConfigured()) {
    const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.addonEnabled !== undefined) body.addon_enabled = patch.addonEnabled;
    if (patch.planTier !== undefined) body.plan_tier = patch.planTier;
    if (patch.monthlyAiLimit !== undefined) body.monthly_ai_limit = patch.monthlyAiLimit;
    if (patch.monthlyEmailLimit !== undefined) body.monthly_email_limit = patch.monthlyEmailLimit;
    if (patch.dailyEmailLimit !== undefined) body.daily_email_limit = patch.dailyEmailLimit;
    if (patch.senderName !== undefined) body.sender_name = patch.senderName;
    if (patch.senderEmail !== undefined) body.sender_email = patch.senderEmail;
    if (patch.senderVerified !== undefined) body.sender_verified = patch.senderVerified;
    const rows = await supaFetch<any[]>(`account_addons?account_id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    if (!rows.length) return null;
    const r = rows[0];
    return {
      accountId: r.account_id,
      email: r.email,
      addonEnabled: Boolean(r.addon_enabled),
      planTier: r.plan_tier,
      monthlyAiLimit: Number(r.monthly_ai_limit),
      monthlyEmailLimit: Number(r.monthly_email_limit),
      dailyEmailLimit: Number(r.daily_email_limit),
      senderName: r.sender_name,
      senderEmail: r.sender_email,
      senderVerified: Boolean(r.sender_verified),
      updatedAt: r.updated_at,
    };
  }

  const db = readLocalDb();
  const cur = db.accounts[accountId];
  if (!cur) return null;
  db.accounts[accountId] = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  writeLocalDb(db);
  return db.accounts[accountId];
}

export async function getMonthlyUsage(accountId: string): Promise<UsageMonthly> {
  const monthKey = currentMonthKey();
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(
      `usage_monthly?account_id=eq.${encodeURIComponent(accountId)}&month_key=eq.${monthKey}&limit=1`
    );
    if (rows.length) {
      return {
        accountId,
        monthKey,
        aiDraftsUsed: Number(rows[0].ai_drafts_used || 0),
        emailsSent: Number(rows[0].emails_sent || 0),
      };
    }
    await supaFetch('usage_monthly', {
      method: 'POST',
      body: JSON.stringify({ account_id: accountId, month_key: monthKey, ai_drafts_used: 0, emails_sent: 0 }),
    });
    return { accountId, monthKey, aiDraftsUsed: 0, emailsSent: 0 };
  }

  const db = readLocalDb();
  const key = `${accountId}:${monthKey}`;
  if (!db.usage[key]) {
    db.usage[key] = { accountId, monthKey, aiDraftsUsed: 0, emailsSent: 0 };
    writeLocalDb(db);
  }
  return db.usage[key];
}

export async function incrementUsage(accountId: string, field: 'aiDraftsUsed' | 'emailsSent'): Promise<UsageMonthly> {
  const usage = await getMonthlyUsage(accountId);
  const nextVal = usage[field] + 1;
  if (isSupabaseConfigured()) {
    const col = field === 'aiDraftsUsed' ? 'ai_drafts_used' : 'emails_sent';
    await supaFetch(`usage_monthly?account_id=eq.${encodeURIComponent(accountId)}&month_key=eq.${usage.monthKey}`, {
      method: 'PATCH',
      body: JSON.stringify({ [col]: nextVal }),
    });
    return { ...usage, [field]: nextVal };
  }

  const db = readLocalDb();
  const key = `${accountId}:${usage.monthKey}`;
  db.usage[key] = { ...usage, [field]: nextVal };
  writeLocalDb(db);
  return db.usage[key];
}

export async function getTodaySentCount(accountId: string): Promise<number> {
  const day = todayDateKey();
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(
      `email_logs?account_id=eq.${encodeURIComponent(accountId)}&sent_at=gte.${day}T00:00:00Z&select=id`
    );
    return rows.length;
  }
  const db = readLocalDb();
  return db.logs.filter((l) => l.accountId === accountId && l.sentAt && l.sentAt.startsWith(day)).length;
}

export async function listTemplates(accountId: string): Promise<EmailTemplate[]> {
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(
      `email_templates?account_id=eq.${encodeURIComponent(accountId)}&order=updated_at.desc`
    );
    if (!rows.length) {
      const defaults = DEFAULT_TEMPLATES(accountId);
      for (const t of defaults) {
        await supaFetch('email_templates', {
          method: 'POST',
          body: JSON.stringify({
            id: t.id,
            account_id: t.accountId,
            name: t.name,
            subject: t.subject,
            body_html: t.bodyHtml,
          }),
        });
      }
      return defaults;
    }
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      name: r.name,
      subject: r.subject,
      bodyHtml: r.body_html,
      updatedAt: r.updated_at,
    }));
  }

  const db = readLocalDb();
  const mine = db.templates.filter((t) => t.accountId === accountId);
  if (!mine.length) {
    const defaults = DEFAULT_TEMPLATES(accountId);
    db.templates.push(...defaults);
    writeLocalDb(db);
    return defaults;
  }
  return mine;
}

export async function saveTemplate(
  accountId: string,
  payload: { id?: string; name: string; subject: string; bodyHtml: string }
): Promise<EmailTemplate> {
  const id = payload.id || `tpl-${Date.now()}`;
  const item: EmailTemplate = {
    id,
    accountId,
    name: payload.name.trim(),
    subject: payload.subject.trim(),
    bodyHtml: payload.bodyHtml,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    await supaFetch('email_templates', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        id: item.id,
        account_id: item.accountId,
        name: item.name,
        subject: item.subject,
        body_html: item.bodyHtml,
        updated_at: item.updatedAt,
      }),
    });
    return item;
  }

  const db = readLocalDb();
  const idx = db.templates.findIndex((t) => t.id === id && t.accountId === accountId);
  if (idx >= 0) db.templates[idx] = item;
  else db.templates.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function deleteTemplate(accountId: string, id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    await supaFetch(`email_templates?id=eq.${encodeURIComponent(id)}&account_id=eq.${encodeURIComponent(accountId)}`, {
      method: 'DELETE',
    });
    return;
  }
  const db = readLocalDb();
  db.templates = db.templates.filter((t) => !(t.id === id && t.accountId === accountId));
  writeLocalDb(db);
}

export async function listSequences(accountId: string): Promise<SequenceRecord[]> {
  if (isSupabaseConfigured()) {
    const seqs = await supaFetch<any[]>(`sequences?account_id=eq.${encodeURIComponent(accountId)}&order=updated_at.desc`);
    const ids = seqs.map((s) => s.id);
    const steps = ids.length
      ? await supaFetch<any[]>(`sequence_steps?sequence_id=in.(${ids.map(encodeURIComponent).join(',')})&order=step_order.asc`)
      : [];
    return seqs.map((s) => ({
      id: s.id,
      accountId: s.account_id,
      name: s.name,
      description: s.description || '',
      status: s.status,
      dailyLimit: Number(s.daily_limit ?? 50),
      stopOnReply: Boolean(s.stop_on_reply),
      stopOnSiteVisit: Boolean(s.stop_on_site_visit),
      stopOnUnsubscribe: Boolean(s.stop_on_unsubscribe),
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      steps: steps
        .filter((st) => st.sequence_id === s.id)
        .map((st) => ({
          id: st.id,
          sequenceId: st.sequence_id,
          stepOrder: Number(st.step_order),
          delayDays: Number(st.delay_days),
          delayHours: Number(st.delay_hours),
          subjectTpl: st.subject_tpl,
          bodyHtmlTpl: st.body_html_tpl,
          attachments: Array.isArray(st.attachments_json) ? st.attachments_json : [],
        })),
    }));
  }
  const db = readLocalDb();
  return db.sequences.filter((s) => s.accountId === accountId);
}

export async function saveSequence(
  accountId: string,
  seq: Omit<SequenceRecord, 'accountId' | 'createdAt' | 'updatedAt'> & { createdAt?: string }
): Promise<SequenceRecord> {
  const now = new Date().toISOString();
  const full: SequenceRecord = {
    ...seq,
    accountId,
    steps: seq.steps.map((st, idx) => ({
      ...st,
      id: st.id || `step-${Date.now()}-${idx}`,
      sequenceId: seq.id,
      stepOrder: idx + 1,
    })),
    createdAt: seq.createdAt || now,
    updatedAt: now,
  };

  if (isSupabaseConfigured()) {
    await supaFetch('sequences', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        id: full.id,
        account_id: full.accountId,
        name: full.name,
        description: full.description,
        status: full.status,
        daily_limit: full.dailyLimit,
        stop_on_reply: full.stopOnReply,
        stop_on_site_visit: full.stopOnSiteVisit,
        stop_on_unsubscribe: full.stopOnUnsubscribe,
        updated_at: now,
      }),
    });
    await supaFetch(`sequence_steps?sequence_id=eq.${encodeURIComponent(full.id)}`, { method: 'DELETE' });
    if (full.steps.length) {
      await supaFetch('sequence_steps', {
        method: 'POST',
        body: JSON.stringify(
          full.steps.map((st) => ({
            id: st.id,
            sequence_id: full.id,
            step_order: st.stepOrder,
            delay_days: st.delayDays,
            delay_hours: st.delayHours,
            subject_tpl: st.subjectTpl,
            body_html_tpl: st.bodyHtmlTpl,
            attachments_json: st.attachments,
          }))
        ),
      });
    }
    return full;
  }

  const db = readLocalDb();
  const idx = db.sequences.findIndex((s) => s.id === full.id && s.accountId === accountId);
  if (idx >= 0) db.sequences[idx] = full;
  else db.sequences.unshift(full);
  writeLocalDb(db);
  return full;
}

export async function deleteSequence(accountId: string, id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    await supaFetch(`sequences?id=eq.${encodeURIComponent(id)}&account_id=eq.${encodeURIComponent(accountId)}`, {
      method: 'DELETE',
    });
    return;
  }
  const db = readLocalDb();
  db.sequences = db.sequences.filter((s) => !(s.id === id && s.accountId === accountId));
  db.enrollments = db.enrollments.filter((e) => !(e.sequenceId === id && e.accountId === accountId));
  writeLocalDb(db);
}

export async function listEnrollments(accountId: string, sequenceId?: string): Promise<SequenceEnrollment[]> {
  if (isSupabaseConfigured()) {
    const q = sequenceId
      ? `sequence_enrollments?account_id=eq.${encodeURIComponent(accountId)}&sequence_id=eq.${encodeURIComponent(sequenceId)}`
      : `sequence_enrollments?account_id=eq.${encodeURIComponent(accountId)}`;
    const rows = await supaFetch<any[]>(q);
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      sequenceId: r.sequence_id,
      leadId: r.lead_id,
      leadName: r.lead_name,
      leadEmail: r.lead_email,
      leadContext: r.lead_context_json || {},
      status: r.status,
      currentStep: Number(r.current_step),
      nextRunAt: r.next_run_at,
      retryCount: Number(r.retry_count || 0),
      stoppedReason: r.stopped_reason || '',
      enrolledAt: r.enrolled_at,
      updatedAt: r.updated_at,
    }));
  }
  const db = readLocalDb();
  return db.enrollments.filter(
    (e) => e.accountId === accountId && (!sequenceId || e.sequenceId === sequenceId)
  );
}

export async function enrollLeads(
  accountId: string,
  sequenceId: string,
  leads: { leadId: string; leadName: string; leadEmail: string; leadContext: EmailVariableContext }[]
): Promise<{ enrolled: number; skippedDuplicates: number; skippedInvalid: number }> {
  const existing = await listEnrollments(accountId, sequenceId);
  const unsubs = await listUnsubscribes(accountId);
  const unsubSet = new Set(unsubs.map((u) => u.email.toLowerCase()));
  const activeSet = new Set(
    existing.filter((e) => e.status === 'active' || e.status === 'paused').map((e) => e.leadId)
  );

  let enrolled = 0;
  let skippedDuplicates = 0;
  let skippedInvalid = 0;
  const now = new Date().toISOString();
  const toInsert: SequenceEnrollment[] = [];

  for (const l of leads) {
    const email = (l.leadEmail || '').trim().toLowerCase();
    if (!email || !email.includes('@') || unsubSet.has(email)) {
      skippedInvalid += 1;
      continue;
    }
    if (activeSet.has(l.leadId)) {
      skippedDuplicates += 1;
      continue;
    }
    activeSet.add(l.leadId);
    toInsert.push({
      id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      accountId,
      sequenceId,
      leadId: l.leadId,
      leadName: l.leadName,
      leadEmail: email,
      leadContext: l.leadContext,
      status: 'active',
      currentStep: 0,
      nextRunAt: now,
      retryCount: 0,
      stoppedReason: '',
      enrolledAt: now,
      updatedAt: now,
    });
    enrolled += 1;
  }

  if (toInsert.length) {
    if (isSupabaseConfigured()) {
      await supaFetch('sequence_enrollments', {
        method: 'POST',
        body: JSON.stringify(
          toInsert.map((e) => ({
            id: e.id,
            account_id: e.accountId,
            sequence_id: e.sequenceId,
            lead_id: e.leadId,
            lead_name: e.leadName,
            lead_email: e.leadEmail,
            lead_context_json: e.leadContext,
            status: e.status,
            current_step: e.currentStep,
            next_run_at: e.nextRunAt,
            retry_count: e.retryCount,
            stopped_reason: e.stoppedReason,
          }))
        ),
      });
    } else {
      const db = readLocalDb();
      db.enrollments.push(...toInsert);
      writeLocalDb(db);
    }
  }

  return { enrolled, skippedDuplicates, skippedInvalid };
}

export async function updateEnrollment(
  id: string,
  patch: Partial<SequenceEnrollment>
): Promise<void> {
  const updatedAt = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const body: Record<string, unknown> = { updated_at: updatedAt };
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.currentStep !== undefined) body.current_step = patch.currentStep;
    if (patch.nextRunAt !== undefined) body.next_run_at = patch.nextRunAt;
    if (patch.retryCount !== undefined) body.retry_count = patch.retryCount;
    if (patch.stoppedReason !== undefined) body.stopped_reason = patch.stoppedReason;
    await supaFetch(`sequence_enrollments?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return;
  }
  const db = readLocalDb();
  const idx = db.enrollments.findIndex((e) => e.id === id);
  if (idx >= 0) {
    db.enrollments[idx] = { ...db.enrollments[idx], ...patch, updatedAt };
    writeLocalDb(db);
  }
}

export async function listDueEnrollments(nowIso: string): Promise<SequenceEnrollment[]> {
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(
      `sequence_enrollments?status=eq.active&next_run_at=lte.${encodeURIComponent(nowIso)}&limit=50`
    );
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      sequenceId: r.sequence_id,
      leadId: r.lead_id,
      leadName: r.lead_name,
      leadEmail: r.lead_email,
      leadContext: r.lead_context_json || {},
      status: r.status,
      currentStep: Number(r.current_step),
      nextRunAt: r.next_run_at,
      retryCount: Number(r.retry_count || 0),
      stoppedReason: r.stopped_reason || '',
      enrolledAt: r.enrolled_at,
      updatedAt: r.updated_at,
    }));
  }
  const db = readLocalDb();
  return db.enrollments.filter((e) => e.status === 'active' && e.nextRunAt && e.nextRunAt <= nowIso);
}

export async function getSequenceById(sequenceId: string): Promise<SequenceRecord | null> {
  if (isSupabaseConfigured()) {
    const seqs = await supaFetch<any[]>(`sequences?id=eq.${encodeURIComponent(sequenceId)}&limit=1`);
    if (!seqs.length) return null;
    const s = seqs[0];
    const steps = await supaFetch<any[]>(
      `sequence_steps?sequence_id=eq.${encodeURIComponent(sequenceId)}&order=step_order.asc`
    );
    return {
      id: s.id,
      accountId: s.account_id,
      name: s.name,
      description: s.description || '',
      status: s.status,
      dailyLimit: Number(s.daily_limit ?? 50),
      stopOnReply: Boolean(s.stop_on_reply),
      stopOnSiteVisit: Boolean(s.stop_on_site_visit),
      stopOnUnsubscribe: Boolean(s.stop_on_unsubscribe),
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      steps: steps.map((st) => ({
        id: st.id,
        sequenceId: st.sequence_id,
        stepOrder: Number(st.step_order),
        delayDays: Number(st.delay_days),
        delayHours: Number(st.delay_hours),
        subjectTpl: st.subject_tpl,
        bodyHtmlTpl: st.body_html_tpl,
        attachments: Array.isArray(st.attachments_json) ? st.attachments_json : [],
      })),
    };
  }
  const db = readLocalDb();
  return db.sequences.find((s) => s.id === sequenceId) || null;
}

export async function listEmailLogs(accountId: string, sequenceId?: string): Promise<EmailLog[]> {
  if (isSupabaseConfigured()) {
    const q = sequenceId
      ? `email_logs?account_id=eq.${encodeURIComponent(accountId)}&sequence_id=eq.${encodeURIComponent(sequenceId)}&order=created_at.desc&limit=200`
      : `email_logs?account_id=eq.${encodeURIComponent(accountId)}&order=created_at.desc&limit=200`;
    const rows = await supaFetch<any[]>(q);
    return rows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      leadId: r.lead_id,
      sequenceId: r.sequence_id,
      stepId: r.step_id,
      enrollmentId: r.enrollment_id,
      idempotencyKey: r.idempotency_key,
      providerMessageId: r.provider_message_id,
      toEmail: r.to_email,
      subject: r.subject,
      status: r.status,
      errorMessage: r.error_message || '',
      sentAt: r.sent_at,
      openedAt: r.opened_at,
      clickedAt: r.clicked_at,
      repliedAt: r.replied_at,
      createdAt: r.created_at,
    }));
  }
  const db = readLocalDb();
  return db.logs.filter((l) => l.accountId === accountId && (!sequenceId || l.sequenceId === sequenceId));
}

export async function findLogByIdempotencyKey(idempotencyKey: string): Promise<EmailLog | null> {
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(
      `email_logs?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
    );
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      accountId: r.account_id,
      leadId: r.lead_id,
      sequenceId: r.sequence_id,
      stepId: r.step_id,
      enrollmentId: r.enrollment_id,
      idempotencyKey: r.idempotency_key,
      providerMessageId: r.provider_message_id,
      toEmail: r.to_email,
      subject: r.subject,
      status: r.status,
      errorMessage: r.error_message || '',
      sentAt: r.sent_at,
      openedAt: r.opened_at,
      clickedAt: r.clicked_at,
      repliedAt: r.replied_at,
      createdAt: r.created_at,
    };
  }
  const db = readLocalDb();
  return db.logs.find((l) => l.idempotencyKey === idempotencyKey) || null;
}

export async function insertOrUpdateLog(log: EmailLog): Promise<void> {
  if (isSupabaseConfigured()) {
    await supaFetch('email_logs', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        id: log.id,
        account_id: log.accountId,
        lead_id: log.leadId,
        sequence_id: log.sequenceId,
        step_id: log.stepId,
        enrollment_id: log.enrollmentId,
        idempotency_key: log.idempotencyKey,
        provider_message_id: log.providerMessageId,
        to_email: log.toEmail,
        subject: log.subject,
        status: log.status,
        error_message: log.errorMessage,
        sent_at: log.sentAt,
        opened_at: log.openedAt,
        clicked_at: log.clickedAt,
        replied_at: log.repliedAt,
      }),
    });
    return;
  }
  const db = readLocalDb();
  const idx = db.logs.findIndex((l) => l.id === log.id);
  if (idx >= 0) db.logs[idx] = log;
  else db.logs.unshift(log);
  writeLocalDb(db);
}

export async function listUnsubscribes(accountId: string): Promise<UnsubscribeRecord[]> {
  if (isSupabaseConfigured()) {
    const rows = await supaFetch<any[]>(`unsubscribes?account_id=eq.${encodeURIComponent(accountId)}`);
    return rows.map((r) => ({ accountId: r.account_id, email: r.email, unsubscribedAt: r.unsubscribed_at }));
  }
  const db = readLocalDb();
  return db.unsubscribes.filter((u) => u.accountId === accountId);
}

export async function recordUnsubscribe(accountId: string, email: string): Promise<void> {
  const clean = email.toLowerCase().trim();
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    await supaFetch('unsubscribes', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({ account_id: accountId, email: clean, unsubscribed_at: now }),
    });
    await supaFetch(
      `sequence_enrollments?account_id=eq.${encodeURIComponent(accountId)}&lead_email=eq.${encodeURIComponent(clean)}&status=in.(active,paused)`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'unsubscribed', stopped_reason: 'Unsubscribed via email link', updated_at: now }),
      }
    );
    return;
  }
  const db = readLocalDb();
  if (!db.unsubscribes.some((u) => u.accountId === accountId && u.email === clean)) {
    db.unsubscribes.push({ accountId, email: clean, unsubscribedAt: now });
  }
  db.enrollments = db.enrollments.map((e) =>
    e.accountId === accountId && e.leadEmail === clean && (e.status === 'active' || e.status === 'paused')
      ? { ...e, status: 'unsubscribed', stoppedReason: 'Unsubscribed via email link', updatedAt: now }
      : e
  );
  writeLocalDb(db);
}

export async function stopEnrollmentsByEvent(
  accountId: string,
  match: { email?: string; leadId?: string; providerMessageId?: string },
  nextStatus: 'replied' | 'site_visit_booked' | 'bounced',
  reason: string
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    if (match.providerMessageId) {
      const logCol = nextStatus === 'replied' ? { status: 'replied', replied_at: now } : { status: 'bounced' };
      await supaFetch(`email_logs?provider_message_id=eq.${encodeURIComponent(match.providerMessageId)}`, {
        method: 'PATCH',
        body: JSON.stringify(logCol),
      });
    }
    if (match.leadId) {
      await supaFetch(
        `sequence_enrollments?account_id=eq.${encodeURIComponent(accountId)}&lead_id=eq.${encodeURIComponent(match.leadId)}&status=in.(active,paused)`,
        { method: 'PATCH', body: JSON.stringify({ status: nextStatus, stopped_reason: reason, updated_at: now }) }
      );
    } else if (match.email) {
      await supaFetch(
        `sequence_enrollments?account_id=eq.${encodeURIComponent(accountId)}&lead_email=eq.${encodeURIComponent(match.email.toLowerCase())}&status=in.(active,paused)`,
        { method: 'PATCH', body: JSON.stringify({ status: nextStatus, stopped_reason: reason, updated_at: now }) }
      );
    }
    return;
  }

  const db = readLocalDb();
  if (match.providerMessageId) {
    db.logs = db.logs.map((l) =>
      l.providerMessageId === match.providerMessageId
        ? { ...l, status: nextStatus === 'replied' ? 'replied' : 'bounced', repliedAt: nextStatus === 'replied' ? now : l.repliedAt }
        : l
    );
  }
  db.enrollments = db.enrollments.map((e) => {
    if (e.accountId !== accountId || (e.status !== 'active' && e.status !== 'paused')) return e;
    const hitLead = match.leadId && e.leadId === match.leadId;
    const hitEmail = match.email && e.leadEmail === match.email.toLowerCase();
    if (!hitLead && !hitEmail) return e;
    return { ...e, status: nextStatus, stoppedReason: reason, updatedAt: now };
  });
  writeLocalDb(db);
}

export async function updateLogByProviderMessageId(
  providerMessageId: string,
  patch: Partial<EmailLog>
): Promise<void> {
  if (isSupabaseConfigured()) {
    const body: Record<string, unknown> = {};
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.openedAt !== undefined) body.opened_at = patch.openedAt;
    if (patch.clickedAt !== undefined) body.clicked_at = patch.clickedAt;
    if (patch.repliedAt !== undefined) body.replied_at = patch.repliedAt;
    if (patch.errorMessage !== undefined) body.error_message = patch.errorMessage;
    await supaFetch(`email_logs?provider_message_id=eq.${encodeURIComponent(providerMessageId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return;
  }
  const db = readLocalDb();
  db.logs = db.logs.map((l) => (l.providerMessageId === providerMessageId ? { ...l, ...patch } : l));
  writeLocalDb(db);
}
