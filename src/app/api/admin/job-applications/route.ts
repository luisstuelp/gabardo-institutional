import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import type { JobApplicationStatus } from '@/services/jobApplications';

const STATUSES: JobApplicationStatus[] = ['new', 'in_review', 'contacted', 'rejected', 'hired', 'archived'];

export async function GET(request: NextRequest) {
  const adminContext = await requireAdminSession();
  if ('error' in adminContext) {
    return NextResponse.json({ error: adminContext.error.message }, { status: adminContext.error.status });
  }

  const status = request.nextUrl.searchParams.get('status');
  if (status && !STATUSES.includes(status as JobApplicationStatus)) {
    return NextResponse.json({ error: 'Status inv\u00e1lido.' }, { status: 400 });
  }

  let query = adminContext.supabase.from('job_applications').select('*').order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: 'N\u00e3o foi poss\u00edvel carregar as candidaturas.' }, { status: 500 });
  }

  return NextResponse.json({ applications: data ?? [] });
}
