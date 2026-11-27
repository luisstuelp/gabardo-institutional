import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import type { QuoteStatus } from '@/services/quotes';

const QUOTE_STATUSES: QuoteStatus[] = ['new', 'in_progress', 'completed', 'archived'];

export async function GET(request: NextRequest) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const status = request.nextUrl.searchParams.get('status');
  if (status && !QUOTE_STATUSES.includes(status as QuoteStatus)) {
    return NextResponse.json({ error: 'Status inv\u00e1lido.' }, { status: 400 });
  }

  const { data, error } = await adminContext.supabase.rpc('admin_list_quotes', {
    p_status: status ? status as QuoteStatus : null,
  });
  if (error) {
    return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar os or\u00e7amentos.' }, { status: 500 });
  }

  return NextResponse.json({ quotes: data ?? [] });
}
