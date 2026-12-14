import { NextRequest, NextResponse } from 'next/server';
import { createServerTrucksSupabaseClient, readTrucksUserFromCookies } from '@/lib/trucksUserAuth';
import { readJsonBodyWithLimit } from '@/lib/apiRateLimit';
import type { ListingType } from '@/types/database';

type FavoritePayload = { vehicleId?: unknown; listingType?: unknown };
type FavoriteField = 'vehicle_id' | 'generic_vehicle_id' | 'equipment_id';
const FAVORITE_FIELDS: Record<ListingType, FavoriteField> = {
  truck: 'vehicle_id',
  vehicle: 'generic_vehicle_id',
  equipment: 'equipment_id',
};
const FAVORITE_COLUMNS = 'id, listing_type, vehicle_id, generic_vehicle_id, equipment_id';

function parseListingType(value: unknown): ListingType | null {
  return value === 'truck' || value === 'vehicle' || value === 'equipment' ? value : null;
}

export async function GET() {
  const user = await readTrucksUserFromCookies();
  if (!user) return NextResponse.json({ error: 'Sessão inválida ou expirada.' }, { status: 401 });

  const supabase = createServerTrucksSupabaseClient() as any;
  const { data, error } = await supabase
    .from('favorites')
    .select(FAVORITE_COLUMNS)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: 'Não foi possível carregar os favoritos.' }, { status: 500 });
  return NextResponse.json({ favorites: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const user = await readTrucksUserFromCookies();
  if (!user) return NextResponse.json({ error: 'Sessão inválida ou expirada.' }, { status: 401 });

  let body: FavoritePayload;
  try {
    body = await readJsonBodyWithLimit<FavoritePayload>(request, 2 * 1024);
  } catch {
    return NextResponse.json({ error: 'Veículo inválido.' }, { status: 400 });
  }

  const listingType = parseListingType(body.listingType) ?? 'truck';
  if (typeof body.vehicleId !== 'string' || !body.vehicleId) {
    return NextResponse.json({ error: 'Veículo inválido.' }, { status: 400 });
  }

  const supabase = createServerTrucksSupabaseClient() as any;
  const field = FAVORITE_FIELDS[listingType];
  const { data: existing, error: lookupError } = await supabase
    .from('favorites')
    .select(FAVORITE_COLUMNS)
    .eq('user_id', user.id)
    .eq('listing_type', listingType)
    .eq(field, body.vehicleId)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: 'Não foi possível consultar os favoritos.' }, { status: 500 });
  if (existing) return NextResponse.json({ favorite: existing });

  const foreignKeys = {
    vehicle_id: listingType === 'truck' ? body.vehicleId : null,
    generic_vehicle_id: listingType === 'vehicle' ? body.vehicleId : null,
    equipment_id: listingType === 'equipment' ? body.vehicleId : null,
  };
  const { data, error } = await supabase
    .from('favorites')
    .insert({ user_id: user.id, listing_type: listingType, ...foreignKeys })
    .select(FAVORITE_COLUMNS)
    .single();

  if (error) return NextResponse.json({ error: 'Não foi possível salvar o favorito.' }, { status: 400 });
  return NextResponse.json({ favorite: data });
}

export async function DELETE(request: NextRequest) {
  const user = await readTrucksUserFromCookies();
  if (!user) return NextResponse.json({ error: 'Sessão inválida ou expirada.' }, { status: 401 });

  const vehicleId = request.nextUrl.searchParams.get('vehicleId');
  const listingType = parseListingType(request.nextUrl.searchParams.get('listingType')) ?? 'truck';
  if (!vehicleId) return NextResponse.json({ error: 'Veículo inválido.' }, { status: 400 });

  const supabase = createServerTrucksSupabaseClient() as any;
  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', user.id)
    .eq('listing_type', listingType)
    .eq(FAVORITE_FIELDS[listingType], vehicleId);

  if (error) return NextResponse.json({ error: 'Não foi possível remover o favorito.' }, { status: 400 });
  return NextResponse.json({ success: true });
}
