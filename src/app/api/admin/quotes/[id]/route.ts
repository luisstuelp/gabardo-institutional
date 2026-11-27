import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import { readJsonBodyWithLimit, RequestBodyTooLargeError } from '@/lib/apiRateLimit';
import type { QuoteStatus } from '@/services/quotes';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const QUOTE_STATUSES: QuoteStatus[] = ['new', 'in_progress', 'completed', 'archived'];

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

  const { data, error } = await adminContext.supabase.rpc('admin_get_quote', { p_id: id });
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar o or\u00e7amento.' }, { status: 500 });
  const quote = data?.[0];
  if (!quote) return NextResponse.json({ error: 'Or\u00e7amento n\u00e3o encontrado.' }, { status: 404 });
  return NextResponse.json(quote);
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

  if (typeof body.status !== 'string' || !QUOTE_STATUSES.includes(body.status as QuoteStatus)) {
    return NextResponse.json({ error: 'Status inv\u00e1lido.' }, { status: 400 });
  }

  const { data, error } = await adminContext.supabase.rpc('admin_update_quote_status', {
    p_id: id,
    p_status: body.status as QuoteStatus,
  });

  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel atualizar o or\u00e7amento.' }, { status: 500 });
  const quote = data?.[0];
  if (!quote) return NextResponse.json({ error: 'Or\u00e7amento n\u00e3o encontrado.' }, { status: 404 });
  return NextResponse.json(quote);
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const id = await getId(context);
  if (!id) return NextResponse.json({ error: 'Identificador inv\u00e1lido.' }, { status: 400 });

  const { data, error } = await adminContext.supabase.rpc('admin_delete_quote', { p_id: id });
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel excluir o or\u00e7amento.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Or\u00e7amento n\u00e3o encontrado.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
