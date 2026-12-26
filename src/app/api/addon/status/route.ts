import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/server/guards';
import {
  getMonthlyUsage,
  getTodaySentCount,
  isSupabaseConfigured,
  updateAccountAddon,
} from '@/lib/server/addon-store';

export async function GET() {
  const guard = await requireSession();
  if (!guard.ok) return guard.response;

  const { account } = guard;
  const usage = await getMonthlyUsage(account.accountId);
  const todaySent = await getTodaySentCount(account.accountId);

  return NextResponse.json({
    account: {
      accountId: account.accountId,
      email: account.email,
      addonEnabled: account.addonEnabled,
      planTier: account.planTier,
      monthlyAiLimit: account.monthlyAiLimit,
      monthlyEmailLimit: account.monthlyEmailLimit,
      dailyEmailLimit: account.dailyEmailLimit,
      senderName: account.senderName,
      senderEmail: account.senderEmail,
      senderVerified: account.senderVerified,
    },
    usage: {
      monthKey: usage.monthKey,
      aiDraftsUsed: usage.aiDraftsUsed,
      emailsSent: usage.emailsSent,
      todaySent,
    },
    capabilities: {
      supabaseConfigured: isSupabaseConfigured(),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireSession();
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const patch: Parameters<typeof updateAccountAddon>[1] = {};

  if (typeof body.addonEnabled === 'boolean') {
    patch.addonEnabled = body.addonEnabled;
    if (body.addonEnabled && guard.account.planTier === 'free') {
      patch.planTier = 'pro';
      patch.monthlyAiLimit = 500;
      patch.monthlyEmailLimit = 3000;
      patch.dailyEmailLimit = 100;
    }
  }
  if (typeof body.senderName === 'string') patch.senderName = body.senderName.trim();
  if (typeof body.senderEmail === 'string') {
    const clean = body.senderEmail.trim().toLowerCase();
    patch.senderEmail = clean;
    patch.senderVerified = Boolean(clean && clean.includes('@'));
  }
  if (typeof body.dailyEmailLimit === 'number' && body.dailyEmailLimit >= 1 && body.dailyEmailLimit <= 500) {
    patch.dailyEmailLimit = Math.floor(body.dailyEmailLimit);
  }

  const updated = await updateAccountAddon(guard.account.accountId, patch);
  return NextResponse.json({ account: updated });
}
