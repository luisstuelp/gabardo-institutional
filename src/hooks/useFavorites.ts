import { useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import { fetchFavorites, addFavorite, clearFavorites, removeFavorite as removeFavoriteThunk } from '@/store/slices/favoritesSlice';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { ListingType } from '@/types/database';
import { getVehicleIdentityKey } from '@/lib/vehicle-routing';

function getFavoriteVehicleId(favorite: {
  listing_type: ListingType;
  vehicle_id: string | null;
  generic_vehicle_id?: string | null;
  equipment_id?: string | null;
}) {
  if (favorite.listing_type === 'vehicle') return favorite.generic_vehicle_id;
  if (favorite.listing_type === 'equipment') return favorite.equipment_id;
  return favorite.vehicle_id;
}

export function useFavorites() {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const { items, isLoading } = useAppSelector((state) => state.favorites);

  useEffect(() => {
    if (user) {
      dispatch(fetchFavorites(user.id));
    } else {
      dispatch(clearFavorites());
    }
  }, [dispatch, user]);

  const favoriteKeys = new Set(items.flatMap((favorite) => {
    const vehicleId = getFavoriteVehicleId(favorite);
    return vehicleId ? [getVehicleIdentityKey({ id: vehicleId, listing_type: favorite.listing_type })] : [];
  }));

  const toggleFavorite = useCallback(async (vehicleId: string, listingType: ListingType = 'truck') => {
    if (!user) {
      toast.error('FaÃ§a login para salvar favoritos');
      return;
    }

    const favoriteKey = getVehicleIdentityKey({ id: vehicleId, listing_type: listingType });
    if (favoriteKeys.has(favoriteKey)) {
      try {
        await dispatch(removeFavoriteThunk({ userId: user.id, vehicleId, listingType })).unwrap();
        toast.success('Removido dos favoritos');
      } catch (error) {
        console.error('Error removing favorite:', error);
        toast.error('Erro ao remover dos favoritos');
      }
    } else {
      try {
        await dispatch(addFavorite({ userId: user.id, vehicleId, listingType })).unwrap();
        toast.success('Adicionado aos favoritos');
      } catch (error) {
        console.error('Error adding favorite:', error);
        toast.error('Erro ao adicionar aos favoritos');
      }
    }
  }, [dispatch, user, favoriteKeys]);

  const isFavorite = useCallback((vehicleId: string, listingType: ListingType = 'truck') =>
    favoriteKeys.has(getVehicleIdentityKey({ id: vehicleId, listing_type: listingType })), [favoriteKeys]);

  return {
    favorites: items,
    isLoading,
    toggleFavorite,
    isFavorite,
    isAuthenticated: !!user,
  };
}
