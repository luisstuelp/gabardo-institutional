import type { Tables } from '@/integrations/supabase/type';
import type { MetricsEvent } from '@/lib/metrics';

export type PostMetricRecord = Tables<'post_metrics'> & {
  posts?: Pick<Tables<'posts'>, 'title' | 'slug'> | null;
};

export type MidiaMetricRecord = Tables<'midia_metrics'> & {
  midia?: Pick<Tables<'midia'>, 'title' | 'url'> | null;
};

export type MetricsOverviewFilters = {
  startDate: string;
  endDate: string;
  metric: MetricsEvent | 'all';
  contentType: 'post' | 'midia' | 'page' | 'all';
  contentIds?: string[];
};

export type MetricsSummaryFilters = {
  contentType?: 'post' | 'midia' | 'page' | 'all';
  contentIds?: string[];
};

export type MetricsTimeseriesPoint = {
  event_date: string;
  total: number;
};

export type MetricsSummaryRow = {
  metric_type: MetricsEvent;
  content_type: 'post' | 'midia' | 'page' | 'all';
  total: number;
  unique_contents: number;
};

export type PageMetricRecord = {
  id: string;
  page_path: string;
  views: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
};

async function requestMetrics<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/admin/metrics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erro desconhecido' }));
    throw new Error(typeof error.error === 'string' ? error.error : 'N\u00e3o foi poss\u00edvel carregar as m\u00e9tricas.');
  }

  const result = (await response.json()) as { data?: T };
  return result.data ?? ([] as T);
}

export async function fetchPostMetrics() {
  return requestMetrics<PostMetricRecord[]>({ type: 'posts' });
}

export async function fetchPageMetrics() {
  return requestMetrics<PageMetricRecord[]>({ type: 'pages' });
}

export async function fetchMidiaMetrics() {
  return requestMetrics<MidiaMetricRecord[]>({ type: 'midia' });
}

export async function fetchQuoteMetrics() {
  return requestMetrics<Array<Pick<Tables<'quotes'>, 'status' | 'created_at'>>>({ type: 'quotes' });
}

export async function fetchMetricsTimeseries(filters: MetricsOverviewFilters) {
  return requestMetrics<MetricsTimeseriesPoint[]>({ type: 'timeseries', ...filters });
}

export async function fetchMetricsSummary(startDate: string, endDate: string, filters: MetricsSummaryFilters = {}) {
  return requestMetrics<MetricsSummaryRow[]>({
    type: 'summary',
    startDate,
    endDate,
    contentType: filters.contentType ?? 'all',
    contentIds: filters.contentIds,
  });
}
