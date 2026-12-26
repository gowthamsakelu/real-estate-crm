import { NextRequest, NextResponse } from 'next/server';
import { requireAddonSession } from '@/lib/server/guards';
import {
  deleteSequence,
  listEmailLogs,
  listEnrollments,
  listSequences,
  saveSequence,
  type SequenceStep,
} from '@/lib/server/addon-store';

export async function GET() {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const accountId = guard.account.accountId;
  const [sequences, enrollments, logs] = await Promise.all([
    listSequences(accountId),
    listEnrollments(accountId),
    listEmailLogs(accountId),
  ]);

  return NextResponse.json({ sequences, enrollments, logs });
}

export async function POST(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const accountId = guard.account.accountId;
  const body = await req.json().catch(() => ({}));

  if (body.action === 'duplicate' && body.sourceId) {
    const all = await listSequences(accountId);
    const src = all.find((s) => s.id === String(body.sourceId));
    if (!src) return NextResponse.json({ error: 'Sequence not found.' }, { status: 404 });
    const newId = `seq-${Date.now()}`;
    const copy = await saveSequence(accountId, {
      id: newId,
      name: `${src.name} (Copy)`,
      description: src.description,
      status: 'draft',
      dailyLimit: src.dailyLimit,
      stopOnReply: src.stopOnReply,
      stopOnSiteVisit: src.stopOnSiteVisit,
      stopOnUnsubscribe: src.stopOnUnsubscribe,
      steps: src.steps.map((st, idx) => ({
        ...st,
        id: `step-${Date.now()}-${idx}`,
        sequenceId: newId,
      })),
    });
    return NextResponse.json({ sequence: copy });
  }

  const id = String(body.id || `seq-${Date.now()}`);
  const name = String(body.name || '').trim();
  if (!name) return NextResponse.json({ error: 'Sequence name is required.' }, { status: 400 });

  const rawSteps = Array.isArray(body.steps) ? body.steps : [];
  const steps: SequenceStep[] = rawSteps.map((st: any, idx: number) => ({
    id: String(st.id || `step-${Date.now()}-${idx}`),
    sequenceId: id,
    stepOrder: idx + 1,
    delayDays: Math.max(0, Number(st.delayDays ?? 0)),
    delayHours: Math.max(0, Number(st.delayHours ?? 0)),
    subjectTpl: String(st.subjectTpl || '').trim(),
    bodyHtmlTpl: String(st.bodyHtmlTpl || ''),
    attachments: Array.isArray(st.attachments) ? st.attachments : [],
  }));

  const saved = await saveSequence(accountId, {
    id,
    name,
    description: String(body.description || ''),
    status: body.status === 'active' || body.status === 'paused' ? body.status : 'draft',
    dailyLimit: Math.max(1, Number(body.dailyLimit ?? 50)),
    stopOnReply: body.stopOnReply !== false,
    stopOnSiteVisit: body.stopOnSiteVisit !== false,
    stopOnUnsubscribe: body.stopOnUnsubscribe !== false,
    steps,
    createdAt: body.createdAt ? String(body.createdAt) : undefined,
  });

  return NextResponse.json({ sequence: saved });
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Sequence id required.' }, { status: 400 });
  await deleteSequence(guard.account.accountId, id);
  return NextResponse.json({ ok: true });
}
