import { NextRequest, NextResponse } from 'next/server';
import { requireAddonSession } from '@/lib/server/guards';
import { enrollLeads, stopEnrollmentsByEvent, updateEnrollment } from '@/lib/server/addon-store';

export async function POST(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const sequenceId = String(body.sequenceId || '');
  const leads = Array.isArray(body.leads) ? body.leads : [];
  if (!sequenceId || !leads.length) {
    return NextResponse.json({ error: 'sequenceId and at least one lead are required.' }, { status: 400 });
  }

  const result = await enrollLeads(guard.account.accountId, sequenceId, leads);
  return NextResponse.json(result);
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  if (body.event === 'site_visit_booked' || body.event === 'replied') {
    await stopEnrollmentsByEvent(
      guard.account.accountId,
      { leadId: body.leadId ? String(body.leadId) : undefined, email: body.email ? String(body.email) : undefined },
      body.event,
      body.event === 'site_visit_booked' ? 'Site visit booked' : 'Lead replied'
    );
    return NextResponse.json({ ok: true });
  }

  if (body.enrollmentId && (body.status === 'paused' || body.status === 'active')) {
    await updateEnrollment(String(body.enrollmentId), {
      status: body.status,
      stoppedReason: body.status === 'paused' ? 'Paused manually' : '',
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Invalid enrollment update.' }, { status: 400 });
}
