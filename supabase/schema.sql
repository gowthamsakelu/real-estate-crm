-- Real Estate CRM: AI Emailer & Sequences Premium Add-on Schema (Supabase Postgres)

create table if not exists public.account_addons (
  account_id text primary key,
  email text not null,
  addon_enabled boolean not null default false,
  plan_tier text not null default 'free',
  monthly_ai_limit integer not null default 100,
  monthly_email_limit integer not null default 1000,
  daily_email_limit integer not null default 50,
  sender_name text not null default 'Estate Admin',
  sender_email text not null default '',
  sender_verified boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_monthly (
  id uuid primary key default gen_random_uuid(),
  account_id text not null references public.account_addons(account_id) on delete cascade,
  month_key text not null,
  ai_drafts_used integer not null default 0,
  emails_sent integer not null default 0,
  unique (account_id, month_key)
);

create table if not exists public.email_templates (
  id text primary key,
  account_id text not null references public.account_addons(account_id) on delete cascade,
  name text not null,
  subject text not null,
  body_html text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.sequences (
  id text primary key,
  account_id text not null references public.account_addons(account_id) on delete cascade,
  name text not null,
  description text not null default '',
  status text not null default 'draft' check (status in ('active', 'paused', 'draft')),
  daily_limit integer not null default 50,
  stop_on_reply boolean not null default true,
  stop_on_site_visit boolean not null default true,
  stop_on_unsubscribe boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sequence_steps (
  id text primary key,
  sequence_id text not null references public.sequences(id) on delete cascade,
  step_order integer not null,
  delay_days integer not null default 0,
  delay_hours integer not null default 0,
  subject_tpl text not null,
  body_html_tpl text not null,
  attachments_json jsonb not null default '[]'::jsonb
);

create table if not exists public.sequence_enrollments (
  id text primary key,
  account_id text not null references public.account_addons(account_id) on delete cascade,
  sequence_id text not null references public.sequences(id) on delete cascade,
  lead_id text not null,
  lead_name text not null default '',
  lead_email text not null,
  lead_context_json jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'replied', 'site_visit_booked', 'unsubscribed', 'bounced', 'failed')),
  current_step integer not null default 0,
  next_run_at timestamptz,
  retry_count integer not null default 0,
  stopped_reason text not null default '',
  enrolled_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_seq_unique_active_lead
  on public.sequence_enrollments (sequence_id, lead_id)
  where status in ('active', 'paused');

create index if not exists idx_seq_due_runs
  on public.sequence_enrollments (status, next_run_at);

create table if not exists public.email_logs (
  id text primary key,
  account_id text not null references public.account_addons(account_id) on delete cascade,
  lead_id text not null default '',
  sequence_id text,
  step_id text,
  enrollment_id text,
  idempotency_key text unique,
  provider_message_id text,
  to_email text not null,
  subject text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'opened', 'clicked', 'replied', 'bounced', 'failed')),
  error_message text not null default '',
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.unsubscribes (
  id uuid primary key default gen_random_uuid(),
  account_id text not null references public.account_addons(account_id) on delete cascade,
  email text not null,
  unsubscribed_at timestamptz not null default now(),
  unique (account_id, email)
);
