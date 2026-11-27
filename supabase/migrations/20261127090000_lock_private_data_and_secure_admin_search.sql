-- Private records and analytics are accessed only through server routes.
-- Public forms and the public metrics collector also use the server key.

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.midia_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_metric_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.quotes,
  public.contact_messages,
  public.job_applications,
  public.user_roles,
  public.admin_audit_logs,
  public.post_metrics,
  public.midia_metrics,
  public.page_metrics,
  public.content_metric_events
FROM PUBLIC, anon, authenticated;

-- Keep service_role access to private records handled by authenticated server
-- routes. Quotes and analytics are available only through narrow RPC functions.
GRANT ALL PRIVILEGES ON TABLE
  public.contact_messages,
  public.job_applications,
  public.user_roles
TO service_role;
GRANT INSERT ON TABLE public.admin_audit_logs TO service_role;
REVOKE ALL PRIVILEGES ON TABLE
  public.quotes,
  public.post_metrics,
  public.midia_metrics,
  public.page_metrics,
  public.content_metric_events
FROM service_role;
REVOKE SELECT, UPDATE, DELETE ON TABLE public.admin_audit_logs FROM service_role;

-- These functions have no dynamic SQL. All request filters are function
-- arguments, so PostgreSQL treats them as values rather than SQL syntax.
CREATE OR REPLACE FUNCTION public.admin_search_audit_logs(
  p_action text DEFAULT NULL,
  p_actor text DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  WITH filters AS (
    SELECT
      NULLIF(btrim(p_action), '') AS action_value,
      CASE
        WHEN NULLIF(btrim(p_actor), '') IS NULL THEN NULL
        ELSE '%' || replace(
          replace(
            replace(btrim(p_actor), E'\\', E'\\\\'),
            '%', E'\\%'
          ),
          '_', E'\\_'
        ) || '%'
      END AS actor_pattern,
      CASE
        WHEN NULLIF(btrim(p_search), '') IS NULL THEN NULL
        ELSE '%' || replace(
          replace(
            replace(btrim(p_search), E'\\', E'\\\\'),
            '%', E'\\%'
          ),
          '_', E'\\_'
        ) || '%'
      END AS search_pattern,
      p_from AS from_value,
      p_to AS to_value,
      LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100) AS limit_value,
      LEAST(GREATEST(COALESCE(p_offset, 0), 0), 10000000) AS offset_value
  ),
  filtered AS (
    SELECT
      logs.id,
      logs.created_at,
      logs.actor_id,
      logs.actor_email,
      logs.role,
      logs.action,
      logs.route,
      logs.method,
      logs.entity_type,
      logs.entity_id,
      logs.description,
      logs.metadata,
      logs.ip_address,
      logs.user_agent
    FROM public.admin_audit_logs AS logs
    CROSS JOIN filters
    WHERE (filters.action_value IS NULL OR logs.action = filters.action_value)
      AND (
        filters.actor_pattern IS NULL
        OR COALESCE(logs.actor_email, '') ILIKE filters.actor_pattern ESCAPE E'\\'
      )
      AND (
        filters.search_pattern IS NULL
        OR COALESCE(logs.action, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.route, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.description, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.actor_email, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.entity_type, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.entity_id, '') ILIKE filters.search_pattern ESCAPE E'\\'
        OR COALESCE(logs.ip_address::text, '') ILIKE filters.search_pattern ESCAPE E'\\'
      )
      AND (filters.from_value IS NULL OR logs.created_at >= filters.from_value)
      AND (filters.to_value IS NULL OR logs.created_at <= filters.to_value)
  ),
  page_rows AS (
    SELECT filtered.*
    FROM filtered
    ORDER BY filtered.created_at DESC, filtered.id DESC
    LIMIT (SELECT limit_value FROM filters)
    OFFSET (SELECT offset_value FROM filters)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM filtered),
    'logs', COALESCE(
      (SELECT jsonb_agg(to_jsonb(page_rows) ORDER BY page_rows.created_at DESC, page_rows.id DESC)
       FROM page_rows),
      '[]'::jsonb
    )
  );
$function$;

-- Quote writes and admin operations use fixed, narrowly scoped RPCs. These
-- functions run with the migration owner, while only service_role may execute
-- them; the browser never receives a database credential with these grants.
CREATE OR REPLACE FUNCTION public.create_quote_request(p_quote jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  inserted_quote public.quotes%ROWTYPE;
BEGIN
  IF jsonb_typeof(p_quote) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Quote payload must be a JSON object';
  END IF;

  INSERT INTO public.quotes (
    name, company, email, phone,
    vehicle_category, vehicle_brand, vehicle_model, vehicle_year, vehicle_value,
    vehicle_observation, origin_state, origin_city, destination_state, destination_city,
    route_observation, message, privacy_accepted, raw_data
  ) VALUES (
    p_quote->>'name',
    NULLIF(p_quote->>'company', ''),
    p_quote->>'email',
    p_quote->>'phone',
    p_quote->>'vehicle_category',
    p_quote->>'vehicle_brand',
    p_quote->>'vehicle_model',
    p_quote->>'vehicle_year',
    p_quote->>'vehicle_value',
    NULLIF(p_quote->>'vehicle_observation', ''),
    p_quote->>'origin_state',
    p_quote->>'origin_city',
    p_quote->>'destination_state',
    p_quote->>'destination_city',
    NULLIF(p_quote->>'route_observation', ''),
    NULLIF(p_quote->>'message', ''),
    COALESCE((p_quote->>'privacy_accepted')::boolean, false),
    COALESCE(p_quote->'raw_data', '{}'::jsonb)
  )
  RETURNING * INTO inserted_quote;

  RETURN jsonb_build_object(
    'id', inserted_quote.id,
    'status', inserted_quote.status,
    'created_at', inserted_quote.created_at
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_quotes(p_status public.quote_status DEFAULT NULL)
RETURNS SETOF public.quotes
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT quote_row.*
  FROM public.quotes AS quote_row
  WHERE p_status IS NULL OR quote_row.status = p_status
  ORDER BY quote_row.created_at DESC, quote_row.id DESC;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_quote(p_id uuid)
RETURNS SETOF public.quotes
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT quote_row.* FROM public.quotes AS quote_row WHERE quote_row.id = p_id;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_quote_status(p_id uuid, p_status public.quote_status)
RETURNS SETOF public.quotes
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  UPDATE public.quotes AS quote_row
  SET status = p_status
  WHERE quote_row.id = p_id
  RETURNING quote_row.*;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_quote(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.quotes AS quote_row WHERE quote_row.id = p_id;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count > 0;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_quote_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('status', quote_row.status, 'created_at', quote_row.created_at)
      ORDER BY quote_row.created_at DESC),
    '[]'::jsonb
  )
  FROM public.quotes AS quote_row;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_post_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object(
      'id', metric.id,
      'post_id', metric.post_id,
      'views', metric.views,
      'external_clicks', metric.external_clicks,
      'shares', metric.shares,
      'last_viewed_at', metric.last_viewed_at,
      'created_at', metric.created_at,
      'updated_at', metric.updated_at,
      'posts', CASE WHEN post_row.id IS NULL THEN NULL
        ELSE jsonb_build_object('title', post_row.title, 'slug', post_row.slug) END
    ) ORDER BY metric.views DESC),
    '[]'::jsonb
  )
  FROM public.post_metrics AS metric
  LEFT JOIN public.posts AS post_row ON post_row.id = metric.post_id;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_midia_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(
    jsonb_agg(jsonb_build_object(
      'id', metric.id,
      'midia_id', metric.midia_id,
      'views', metric.views,
      'external_clicks', metric.external_clicks,
      'shares', metric.shares,
      'last_viewed_at', metric.last_viewed_at,
      'created_at', metric.created_at,
      'updated_at', metric.updated_at,
      'midia', CASE WHEN midia_row.id IS NULL THEN NULL
        ELSE jsonb_build_object('title', midia_row.title, 'url', midia_row.url) END
    ) ORDER BY metric.views DESC),
    '[]'::jsonb
  )
  FROM public.midia_metrics AS metric
  LEFT JOIN public.midia AS midia_row ON midia_row.id = metric.midia_id;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_page_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(jsonb_agg(to_jsonb(metric) ORDER BY metric.views DESC), '[]'::jsonb)
  FROM public.page_metrics AS metric;
$function$;

-- Do not expose the private search function or aggregate queries through the
-- anon/authenticated PostgREST roles. The app's server routes verify the
-- HttpOnly admin session before using service_role.
REVOKE ALL ON FUNCTION public.admin_search_audit_logs(
  text, text, text, timestamptz, timestamptz, integer, integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_search_audit_logs(
  text, text, text, timestamptz, timestamptz, integer, integer
) TO service_role;

REVOKE ALL ON FUNCTION public.create_quote_request(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_list_quotes(public.quote_status) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_quote(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_quote_status(uuid, public.quote_status) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_delete_quote(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_quote_metrics() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_post_metrics() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_midia_metrics() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_page_metrics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_quote_request(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_quotes(public.quote_status) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_quote(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_quote_status(uuid, public.quote_status) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_quote(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_quote_metrics() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_post_metrics() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_midia_metrics() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_page_metrics() TO service_role;

REVOKE EXECUTE ON FUNCTION public.get_metrics_timeseries(date, date, text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_metrics_timeseries(date, date, text, text, text[])
  FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.get_metrics_timeseries(date, date, text, text, text[]) SECURITY DEFINER;
ALTER FUNCTION public.get_metrics_timeseries(date, date, text, text, text[])
  SET search_path = pg_catalog, public;
GRANT EXECUTE ON FUNCTION public.get_metrics_timeseries(date, date, text, text, text[])
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.get_metrics_summary(date, date)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_metrics_summary(date, date, text, text[])
  FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.get_metrics_summary(date, date, text, text[]) SECURITY DEFINER;
ALTER FUNCTION public.get_metrics_summary(date, date, text, text[])
  SET search_path = pg_catalog, public;
GRANT EXECUTE ON FUNCTION public.get_metrics_summary(date, date, text, text[])
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.increment_post_metric(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_midia_metric(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_page_metric(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_post_metric(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_midia_metric(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_page_metric(text, text) TO service_role;
