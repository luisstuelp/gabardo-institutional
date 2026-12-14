import type { ListingType, Vehicle } from '@/types/database';

const LISTING_TYPES = new Set<ListingType>(['truck', 'vehicle', 'equipment']);

export function parseListingType(value: string | null | undefined): ListingType | undefined {
  return value && LISTING_TYPES.has(value as ListingType) ? (value as ListingType) : undefined;
}

export function getVehicleDetailHref(vehicle: Pick<Vehicle, 'slug' | 'listing_type'>): string {
  const listingType = vehicle.listing_type ?? 'truck';
  return `/veiculos/tipo/${listingType}/${encodeURIComponent(vehicle.slug)}`;
}

export function getVehicleIdentityKey(vehicle: Pick<Vehicle, 'id' | 'listing_type'>): string {
  return `${vehicle.listing_type ?? 'truck'}:${vehicle.id}`;
}

export function getListingTypeLabel(listingType?: ListingType): string {
  if (listingType === 'equipment') return 'Equipamento';
  if (listingType === 'vehicle') return 'Veículo';
  return 'Caminhão';
}
