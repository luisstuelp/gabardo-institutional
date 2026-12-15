import type { ListingType } from '@/types/database';

type LeadListingReference = {
  listing_type?: ListingType | string | null;
  vehicle_id?: string | null;
  generic_vehicle_id?: string | null;
  equipment_id?: string | null;
};

const LISTING_TABLES: Record<ListingType, 'vehicles' | 'generic_vehicles' | 'equipment'> = {
  truck: 'vehicles',
  vehicle: 'generic_vehicles',
  equipment: 'equipment',
};

function getListingReference(lead: LeadListingReference): { listingType: ListingType; listingId: string | null } {
  const listingType = lead.listing_type === 'vehicle' || lead.listing_type === 'equipment' || lead.listing_type === 'truck'
    ? lead.listing_type
    : 'truck';

  if (listingType === 'vehicle') return { listingType, listingId: lead.generic_vehicle_id ?? null };
  if (listingType === 'equipment') return { listingType, listingId: lead.equipment_id ?? null };
  return { listingType, listingId: lead.vehicle_id ?? null };
}

export async function attachLeadListings<T extends LeadListingReference>(supabase: any, leads: T[], select = '*') {
  const groupedIds: Record<ListingType, Set<string>> = {
    truck: new Set(),
    vehicle: new Set(),
    equipment: new Set(),
  };

  leads.forEach((lead) => {
    const { listingType, listingId } = getListingReference(lead);
    if (listingId) groupedIds[listingType].add(listingId);
  });

  const listingTypes = (Object.keys(groupedIds) as ListingType[]).filter((type) => groupedIds[type].size > 0);
  const viewResults = await Promise.all(listingTypes.map((listingType) =>
    supabase
      .from('catalog_listings')
      .select(select)
      .eq('listing_type', listingType)
      .in('id', [...groupedIds[listingType]])
  ));

  const listingsByKey = new Map<string, Record<string, unknown>>();
  if (viewResults.some((result) => result.error)) {
    // Keep leads readable while the unified view migration is being applied.
    const tableResults = await Promise.all(listingTypes.map((listingType) =>
      supabase
        .from(LISTING_TABLES[listingType])
        .select('id,title,slug')
        .in('id', [...groupedIds[listingType]])
    ));
    const failedTableResult = tableResults.find((result) => result.error);
    if (failedTableResult) return { data: null, error: failedTableResult.error };

    tableResults.forEach((result, index) => {
      const listingType = listingTypes[index];
      (result.data ?? []).forEach((listing: Record<string, unknown> & { id: string }) => {
        listingsByKey.set(`${listingType}:${listing.id}`, { ...listing, listing_type: listingType });
      });
    });
  } else {
    viewResults.forEach((result) => {
      (result.data ?? []).forEach((listing: Record<string, unknown> & { id: string; listing_type: ListingType }) => {
        listingsByKey.set(`${listing.listing_type}:${listing.id}`, listing);
      });
    });
  }

  return {
    data: leads.map((lead) => {
      const { listingType, listingId } = getListingReference(lead);
      return { ...lead, vehicle: listingId ? listingsByKey.get(`${listingType}:${listingId}`) ?? null : null };
    }),
    error: null,
  };
}
