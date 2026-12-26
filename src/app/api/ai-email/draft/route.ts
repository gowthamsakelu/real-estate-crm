import { NextRequest, NextResponse } from 'next/server';
import { requireAddonSession } from '@/lib/server/guards';
import { getMonthlyUsage, incrementUsage } from '@/lib/server/addon-store';

interface DraftLeadInput {
  name?: string;
  interestType?: string;
  propertyType?: string;
  configuration?: string;
  preferredLocation?: string;
  budgetText?: string;
  timeline?: string;
  notes?: string;
  assignedToName?: string;
}

interface DraftPropertyInput {
  title?: string;
  project?: string;
  location?: string;
  priceText?: string;
  configuration?: string;
  area?: string;
  possession?: string;
}

function buildGroundedFallback(
  lead: DraftLeadInput,
  props: DraftPropertyInput[],
  tone: string,
  length: string,
  purpose: string
): { subject: string; bodyHtml: string } {
  const name = lead.name || 'there';
  const top = props[0];
  const reqSummary = [lead.configuration, lead.propertyType].filter(Boolean).join(' ') || 'property';
  const loc = lead.preferredLocation || top?.location || 'your preferred location';
  const advisor = lead.assignedToName || 'Estate Advisory Team';

  const subjectMap: Record<string, string> = {
    'Initial Outreach': `${reqSummary} options in ${loc} for ${name}`,
    'Property Match': top ? `${top.project || top.title} — ${reqSummary} match in ${loc}` : `Matched ${reqSummary} options in ${loc}`,
    'Site Visit Invite': top ? `Site visit invite: ${top.project || top.title} (${loc})` : `Schedule your ${loc} site visit`,
    'Follow-up': `Following up on your ${reqSummary} search in ${loc}`,
  };

  const greeting = tone === 'Warm & Friendly' ? `<p>Hi ${name},</p>` : `<p>Dear ${name},</p>`;
  const intro =
    purpose === 'Site Visit Invite'
      ? `<p>I would be glad to arrange a private site visit for your <strong>${reqSummary}</strong> requirement in <strong>${loc}</strong>${lead.budgetText ? ` (${lead.budgetText})` : ''}.</p>`
      : `<p>Thank you for sharing your interest in a <strong>${reqSummary}</strong> to ${(lead.interestType || 'buy').toLowerCase()} in <strong>${loc}</strong>${lead.budgetText ? ` within ${lead.budgetText}` : ''}.</p>`;

  const propBlock = top
    ? `<p>Based on your criteria, here is a verified match from our portfolio:</p><ul><li><strong>${top.title || top.project}</strong>${top.location ? ` — ${top.location}` : ''}</li>${top.priceText ? `<li>Listed Price: ${top.priceText}</li>` : ''}${top.configuration || top.area ? `<li>Details: ${[top.configuration, top.area].filter(Boolean).join(' · ')}</li>` : ''}${top.possession ? `<li>Possession: ${top.possession}</li>` : ''}</ul>`
    : '';

  const extra =
    length === 'Detailed' && lead.timeline
      ? `<p>Given your timeline (${lead.timeline}), I can share floor plans and exact unit availability on a quick call.</p>`
      : '';

  const cta =
    length === 'Short'
      ? `<p>Would you like me to share the floor plans or schedule a visit this week?</p>`
      : `<p>Please let me know a convenient time for a brief call or site visit so we can walk through these details.</p>`;

  const signoff = `<p>Warm regards,<br/>${advisor}</p>`;

  return {
    subject: subjectMap[purpose] || subjectMap['Follow-up'],
    bodyHtml: `${greeting}${intro}${propBlock}${extra}${cta}${signoff}`,
  };
}

export async function POST(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const { account } = guard;
  const usage = await getMonthlyUsage(account.accountId);
  if (usage.aiDraftsUsed >= account.monthlyAiLimit) {
    return NextResponse.json(
      { error: `Monthly AI draft limit (${account.monthlyAiLimit}) reached.`, code: 'LIMIT_REACHED' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const lead = (body.lead || {}) as DraftLeadInput;
  const matchedProperties = (Array.isArray(body.matchedProperties) ? body.matchedProperties : []) as DraftPropertyInput[];
  const tone = String(body.tone || 'Professional');
  const length = String(body.length || 'Medium');
  const purpose = String(body.purpose || 'Property Match');

  const systemPrompt = [
    'You are a real estate CRM email assistant.',
    'STRICT GROUNDING RULE: Never invent prices, discounts, offers, unit availability, possession dates, or RERA numbers.',
    'Use ONLY facts explicitly present in the provided JSON context. If a detail is missing, omit it or use general phrasing.',
    'Return ONLY valid JSON with two string keys: "subject" and "bodyHtml" (clean HTML using <p>, <strong>, <ul>, <li>, <br/> only).',
  ].join(' ');

  const userPrompt = JSON.stringify({
    tone,
    length,
    purpose,
    lead,
    matchedProperties: matchedProperties.slice(0, 3),
  });

  let draft: { subject: string; bodyHtml: string } | null = null;
  let provider = 'grounded_template';

  if (process.env.GEMINI_API_KEY) {
    try {
      const gemRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
          }),
        }
      );
      if (gemRes.ok) {
        const gemJson = await gemRes.json();
        const raw = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.subject && parsed?.bodyHtml) {
            draft = { subject: String(parsed.subject), bodyHtml: String(parsed.bodyHtml) };
            provider = 'gemini';
          }
        }
      }
    } catch {
      // Fall back to grounded template below
    }
  } else if (process.env.OPENAI_API_KEY) {
    try {
      const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (oaiRes.ok) {
        const oaiJson = await oaiRes.json();
        const raw = oaiJson?.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.subject && parsed?.bodyHtml) {
            draft = { subject: String(parsed.subject), bodyHtml: String(parsed.bodyHtml) };
            provider = 'openai';
          }
        }
      }
    } catch {
      // Fall back to grounded template below
    }
  }

  if (!draft) {
    draft = buildGroundedFallback(lead, matchedProperties, tone, length, purpose);
  }

  const nextUsage = await incrementUsage(account.accountId, 'aiDraftsUsed');
  return NextResponse.json({
    subject: draft.subject,
    bodyHtml: draft.bodyHtml,
    provider,
    usage: nextUsage,
  });
}
