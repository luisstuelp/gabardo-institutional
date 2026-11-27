import { NextRequest, NextResponse } from 'next/server';

import { requireAdminSession } from '@/lib/adminAccess';

const DEFAULT_PER_PAGE = 50;
const MAX_PER_PAGE = 100;
const MAX_PAGE = 100_001;

function clampPerPage(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return DEFAULT_PER_PAGE;
  }

  return Math.min(Math.max(Math.floor(value), 1), MAX_PER_PAGE);
}

function parsePage(value: number): number {
  if (!Number.isFinite(value) || value < 1) {
    return 1;
  }

  return Math.min(Math.floor(value), MAX_PAGE);
}

function parseDate(value: string | null): string | null {
  if (!value || value.length > 64) {
    return null;
  }

  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export async function GET(request: NextRequest) {
  const adminContext = await requireAdminSession();

  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const {
    supabase,
    session: { userId: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
  } = adminContext;

  const searchParams = new URL(request.url).searchParams;
  const page = parsePage(Number(searchParams.get('page')));
  const perPage = clampPerPage(Number(searchParams.get('perPage')));
  const actionFilter = searchParams.get('action')?.trim().slice(0, 100) || null;
  const actorFilter = searchParams.get('actor')?.trim().slice(0, 200) || null;
  const searchTerm = searchParams.get('search')?.trim().slice(0, 200) || null;
  const fromDate = parseDate(searchParams.get('from'));
  const toDate = parseDate(searchParams.get('to'));
  const offset = (page - 1) * perPage;

  const rpcClient = supabase as unknown as {
    rpc: (
      functionName: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  };

  const { data, error } = await rpcClient.rpc('admin_search_audit_logs', {
    p_action: actionFilter,
    p_actor: actorFilter,
    p_search: searchTerm,
    p_from: fromDate,
    p_to: toDate,
    p_limit: perPage,
    p_offset: offset,
  });

  if (error) {
    return NextResponse.json(
      { error: 'N\u00e3o foi poss\u00edvel carregar os logs administrativos.', details: error.message },
      { status: 500 },
    );
  }

  const result = data && typeof data === 'object' ? data as { logs?: unknown; total?: unknown } : null;
  const rows = result && Array.isArray(result.logs) ? result.logs : [];
  const logs = rows.map((row) => {
    const log = row as Record<string, unknown>;
    return {
      id: log.id,
      created_at: log.created_at,
      actor_id: log.actor_id,
      actor_email: log.actor_email,
      role: log.role,
      action: log.action,
      description: log.description,
      route: log.route,
      method: log.method,
      entity_type: log.entity_type,
      entity_id: log.entity_id,
      metadata: typeof log.metadata === 'object' && log.metadata !== null ? log.metadata : {},
      ip_address: log.ip_address,
      user_agent: log.user_agent,
    };
  });

  const parsedTotal = Number(result?.total ?? 0);
  const total = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;
  const totalPages = total === 0 ? 1 : Math.max(1, Math.ceil(total / perPage));

  return NextResponse.json({
    logs,
    pagination: { page, perPage, total, totalPages },
    filters: { action: actionFilter, actor: actorFilter, search: searchTerm, from: fromDate, to: toDate },
    currentAdmin: { id: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
  });
}
