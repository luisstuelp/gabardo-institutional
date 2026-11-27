import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import type { ContactStatus } from '@/services/contacts';

const CONTACT_STATUSES: ContactStatus[] = ['new', 'in_progress', 'completed', 'archived'];

export async function GET(request: NextRequest) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const status = request.nextUrl.searchParams.get('status');
  if (status && !CONTACT_STATUSES.includes(status as ContactStatus)) {
    return NextResponse.json({ error: 'Status inv\u00e1lido.' }, { status: 400 });
  }

  let query = adminContext.supabase.from('contact_messages').select('*').order('created_at', { ascending: false });
  if (status) query = query.eq('status', status as ContactStatus);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar as mensagens de contato.' }, { status: 500 });
  }

  return NextResponse.json({ contacts: data ?? [] });
}
