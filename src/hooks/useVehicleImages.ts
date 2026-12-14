import { useQuery } from '@tanstack/react-query';
import { getVehicleImages } from '@/api/endpoints/vehicles';
import { VehicleImage } from '@/types/database';
import type { ListingType } from '@/types/database';

async function fetchVehicleImages(vehicleId: string, listingType: ListingType): Promise<VehicleImage[]> {
  const result = await getVehicleImages(vehicleId, listingType);
  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data ?? [];
}

export function useVehicleImages(vehicleId: string, listingType: ListingType) {
  return useQuery({
    queryKey: ['vehicle-images', listingType, vehicleId],
    queryFn: () => fetchVehicleImages(vehicleId, listingType),
    enabled: !!vehicleId,
    staleTime: 30_000,
  });
}
