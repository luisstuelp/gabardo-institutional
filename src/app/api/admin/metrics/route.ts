import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import { readJsonBodyWithLimit, RequestBodyTooLargeError } from '@/lib/apiRateLimit';

type MetricsRequest = {
  type?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  metric?: unknown;
  contentType?: unknown;
  contentIds?: unknown;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const METRICS = ['view', 'external_click', 'share', 'all'] as const;
const CONTENT_TYPES = ['post', 'midia', 'page', 'all'] as const;

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isContentIds(value: unknown): value is string[] | null {
  return value === undefined || value === null || (
    Array.isArray(value) && value.length <= 100 && value.every((id) => typeof id === 'string' && id.length <= 500)
  );
}

export async function POST(request: NextRequest) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  let body: MetricsRequest;
  try {
    body = await readJsonBodyWithLimit<MetricsRequest>(request, 16 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyTooLargeError ? 413 : 400;
    return NextResponse.json({ error: 'Corpo da solicita\u00e7\u00e3o inv\u00e1lido.' }, { status });
  }

  const aggregateFunctions = {
    quotes: 'admin_get_quote_metrics',
    posts: 'admin_get_post_metrics',
    midia: 'admin_get_midia_metrics',
    pages: 'admin_get_page_metrics',
  } as const;
  if (body.type === 'quotes' || body.type === 'posts' || body.type === 'midia' || body.type === 'pages') {
    const { data, error } = await adminContext.supabase.rpc(aggregateFunctions[body.type], {});
    if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar as m\u00e9tricas.' }, { status: 500 });
    return NextResponse.json({ data: Array.isArray(data) ? data : [] });
  }

  if (body.type !== 'timeseries' && body.type !== 'summary') {
    return NextResponse.json({ error: 'Tipo de m\u00e9trica inv\u00e1lido.' }, { status: 400 });
  }

  if (
    !isDate(body.startDate) ||
    !isDate(body.endDate) ||
    body.startDate > body.endDate ||
    !isContentIds(body.contentIds)
  ) {
    return NextResponse.json({ error: 'Filtros de m\u00e9tricas inv\u00e1lidos.' }, { status: 400 });
  }

  const contentIds = body.contentIds?.length ? body.contentIds : null;
  const rpcClient = adminContext.supabase as unknown as {
    rpc: (
      functionName: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  };

  const isTimeseries = body.type === 'timeseries';
  if (
    (isTimeseries && (!METRICS.includes(body.metric as typeof METRICS[number]) || !CONTENT_TYPES.includes(body.contentType as typeof CONTENT_TYPES[number]))) ||
    (!isTimeseries && body.contentType !== undefined && !CONTENT_TYPES.includes(body.contentType as typeof CONTENT_TYPES[number]))
  ) {
    return NextResponse.json({ error: 'Filtros de m\u00e9tricas inv\u00e1lidos.' }, { status: 400 });
  }

  const functionName = isTimeseries ? 'get_metrics_timeseries' : 'get_metrics_summary';
  const args = isTimeseries
    ? {
        start_date: body.startDate,
        end_date: body.endDate,
        metric_filter: body.metric,
        content_filter: body.contentType,
        content_ids: contentIds,
      }
    : {
        start_date: body.startDate,
        end_date: body.endDate,
        content_filter: body.contentType ?? 'all',
        content_ids: contentIds,
      };

  const { data, error } = await rpcClient.rpc(functionName, args);
  if (error) return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel consultar as m\u00e9tricas.' }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
}
