import { NextResponse } from 'next/server';
import { createServerTrucksSupabaseClient, readTrucksUserFromCookies } from '@/lib/trucksUserAuth';
import { attachLeadListings } from '@/lib/attachLeadListings';

export async function GET() {
  const user = await readTrucksUserFromCookies();
  if (!user) return NextResponse.json({ error: 'Sessão inválida ou expirada.' }, { status: 401 });

  const supabase = createServerTrucksSupabaseClient();
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: 'Não foi possível carregar as propostas.' }, { status: 500 });

  const attached = await attachLeadListings(supabase, data ?? []);
  if (attached.error) return NextResponse.json({ error: 'Não foi possível carregar os anúncios.' }, { status: 500 });
  return NextResponse.json({ proposals: attached.data ?? [] }, { headers: { 'Cache-Control': 'no-store' } });
}
