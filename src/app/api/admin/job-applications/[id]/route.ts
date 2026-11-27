import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import { readJsonBodyWithLimit, RequestBodyTooLargeError } from '@/lib/apiRateLimit';
import type { JobApplicationStatus } from '@/services/jobApplications';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STATUSES: JobApplicationStatus[] = ['new', 'in_review', 'contacted', 'rejected', 'hired', 'archived'];
type RouteContext = { params: Promise<{ id: string }> };

async function getId(context: RouteContext) {
  const { id } = await context.params;
  return UUID_PATTERN.test(id) ? id : null;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const id = await getId(context);
  if (!id) return NextResponse.json({ error: 'Identificador inv\u00e1lido.' }, { status: 400 });
  const { data, error } = await adminContext.supabase.from('job_applications').select('*').eq('id', id).maybeSingle();
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar a candidatura.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Candidatura n\u00e3o encontrada.' }, { status: 404 });
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const id = await getId(context);
  if (!id) return NextResponse.json({ error: 'Identificador inv\u00e1lido.' }, { status: 400 });
  let body: { status?: unknown };
  try {
    body = await readJsonBodyWithLimit<{ status?: unknown }>(request, 4 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyTooLargeError ? 413 : 400;
    return NextResponse.json({ error: 'Corpo da solicita\u00e7\u00e3o inv\u00e1lido.' }, { status });
  }

  if (typeof body.status !== 'string' || !STATUSES.includes(body.status as JobApplicationStatus)) {
    return NextResponse.json({ error: 'Status inv\u00e1lido.' }, { status: 400 });
  }

  const { data, error } = await adminContext.supabase
    .from('job_applications')
    .update({ status: body.status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel atualizar a candidatura.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Candidatura n\u00e3o encontrada.' }, { status: 404 });
  return NextResponse.json(data);
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const id = await getId(context);
  if (!id) return NextResponse.json({ error: 'Identificador inv\u00e1lido.' }, { status: 400 });
  const { data, error } = await adminContext.supabase
    .from('job_applications')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel excluir a candidatura.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Candidatura n\u00e3o encontrada.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
