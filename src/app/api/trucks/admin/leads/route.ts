import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAccess';
import { attachLeadListings } from '@/lib/attachLeadListings';
import { createServerTrucksSupabaseClient } from '@/lib/trucksUserAuth';
import { readJsonBodyWithLimit } from '@/lib/apiRateLimit';

type UpdateLeadPayload = { id?: unknown; status?: unknown };
const LEAD_STATUSES = new Set(['new', 'contacted', 'closed', 'lost']);
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function attachListingReferencesFallback(leads: Array<Record<string, any>>) {
  return leads.map((lead) => {
    const listingType = lead.listing_type === 'vehicle' || lead.listing_type === 'equipment'
      ? lead.listing_type
      : 'truck';
    const listingId = listingType === 'equipment'
      ? lead.equipment_id
      : listingType === 'vehicle'
        ? lead.generic_vehicle_id
        : lead.vehicle_id;
    if (!listingId) return { ...lead, vehicle: null };

    const label = listingType === 'equipment' ? 'Equipamento' : listingType === 'vehicle' ? 'Veículo' : 'Caminhão';
    return {
      ...lead,
      vehicle: { id: listingId, title: `${label} (anúncio)`, slug: '', listing_type: listingType },
    };
  });
}

async function requireAdmin() {
  const admin = await requireAdminSession();
  if ('error' in admin) {
    return NextResponse.json({ error: admin.error.message }, { status: admin.error.status, headers: NO_STORE_HEADERS });
  }
  return null;
}

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const supabase = createServerTrucksSupabaseClient();
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to read admin vehicle leads:', error);
      return NextResponse.json({ error: 'Não foi possível carregar as propostas.' }, { status: 500, headers: NO_STORE_HEADERS });
    }

    const attached = await attachLeadListings(supabase, data ?? [], 'id,title,slug,listing_type');
    if (attached.error) {
      console.error('Failed to resolve listing references for admin leads:', attached.error);
      return NextResponse.json({ leads: attachListingReferencesFallback(data ?? []) }, { headers: NO_STORE_HEADERS });
    }

    return NextResponse.json({ leads: attached.data ?? [] }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Unexpected error reading admin vehicle leads:', error);
    return NextResponse.json({ error: 'Não foi possível carregar as propostas.' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function PATCH(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: UpdateLeadPayload;
  try {
    body = await readJsonBodyWithLimit<UpdateLeadPayload>(request, 4 * 1024);
  } catch {
    return NextResponse.json({ error: 'Dados da proposta inválidos.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  if (
    typeof body.id !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id) ||
    typeof body.status !== 'string' ||
    !LEAD_STATUSES.has(body.status)
  ) {
    return NextResponse.json({ error: 'Informe uma proposta e um status válidos.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  try {
    const supabase = createServerTrucksSupabaseClient();
    const { data, error } = await supabase
      .from('leads')
      .update({ status: body.status })
      .eq('id', body.id)
      .select('*')
      .single();

    if (error) {
      console.error('Failed to update admin vehicle lead:', error);
      return NextResponse.json({ error: 'Não foi possível atualizar o status da proposta.' }, { status: 500, headers: NO_STORE_HEADERS });
    }

    return NextResponse.json({ lead: data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Unexpected error updating admin vehicle lead:', error);
    return NextResponse.json({ error: 'Não foi possível atualizar o status da proposta.' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
