import { NextRequest, NextResponse } from 'next/server';
import { requireAddonSession } from '@/lib/server/guards';
import { deleteTemplate, listTemplates, saveTemplate } from '@/lib/server/addon-store';

export async function GET() {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;
  const templates = await listTemplates(guard.account.accountId);
  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const subject = String(body.subject || '').trim();
  const bodyHtml = String(body.bodyHtml || '');
  if (!name || !subject) {
    return NextResponse.json({ error: 'Template name and subject are required.' }, { status: 400 });
  }
  const template = await saveTemplate(guard.account.accountId, {
    id: body.id ? String(body.id) : undefined,
    name,
    subject,
    bodyHtml,
  });
  return NextResponse.json({ template });
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAddonSession();
  if (!guard.ok) return guard.response;
  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Template id required.' }, { status: 400 });
  await deleteTemplate(guard.account.accountId, id);
  return NextResponse.json({ ok: true });
}
