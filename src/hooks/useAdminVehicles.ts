import { useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import {
    fetchVehicles,
    deleteVehicle as deleteVehicleThunk,
    fetchVehicleById,
    clearSelectedVehicle,
    createVehicle as createVehicleThunk,
    updateVehicle as updateVehicleThunk
} from '@/store/slices/vehiclesSlice';
import type { ListingType, Vehicle } from '@/types/database';
import { toast } from 'sonner';

export type VehicleFormData = Omit<Vehicle, 'id' | 'created_at' | 'updated_at'>;

function slugifyVehicle(value: string): string {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'veiculo';
}

export function useAdminVehicles() {
    const dispatch = useAppDispatch();
    const { items, isLoading, error } = useAppSelector((state) => state.vehicles);

    // Initial fetch
    useEffect(() => {
        // Always fetch fresh data for admin view, or rely on cache?
        // For admin, valid to fetch on mount.
        dispatch(fetchVehicles({ sortBy: 'created_at', includeUnavailable: true }));
    }, [dispatch]);

    const deleteVehicle = useCallback(async (id: string, listingType: Vehicle['listing_type'] = 'truck') => {
        try {
            await dispatch(deleteVehicleThunk({ id, listingType })).unwrap();
            toast.success('Veículo removido com sucesso');
        } catch (err) {
            console.error('Error deleting vehicle:', err);
            toast.error('Erro ao remover veículo');
            throw err;
        }
    }, [dispatch]);

    return {
        vehicles: items,
        isLoading,
        error,
        deleteVehicle, // Now a function, not an object with mutateAsync
    };
}

export function useAdminVehicle(id: string | undefined, listingType?: ListingType) {
    const dispatch = useAppDispatch();
    const {
        selectedVehicle,
        selectedVehicleQueryKey,
        isLoadingSelectedVehicle,
        selectedVehicleError,
    } = useAppSelector((state) => state.vehicles);

    useEffect(() => {
        if (id) {
            dispatch(fetchVehicleById({ id, listingType }));
        } else {
            dispatch(clearSelectedVehicle());
        }
    }, [dispatch, id, listingType]);

    return {
        data: id && selectedVehicleQueryKey === `id:${listingType ?? '*'}:${id}` && selectedVehicle?.id === id
            ? selectedVehicle
            : null,
        isLoading: Boolean(id) && (
            selectedVehicleQueryKey !== `id:${listingType ?? '*'}:${id}` || isLoadingSelectedVehicle
        ),
        error: selectedVehicleError,
    };
}

export function useAdminVehicleMutations() {
    const dispatch = useAppDispatch();
    const existingVehicles = useAppSelector((state) => state.vehicles.items);

    const createVehicle = useCallback(async (data: any) => {
        try {
            const baseSlug = slugifyVehicle(data.slug || data.title || 'veiculo');
            const existingSlugs = new Set(existingVehicles.map((vehicle) => vehicle.slug));
            let slug = baseSlug;
            let suffix = 2;
            while (existingSlugs.has(slug)) {
                slug = `${baseSlug}-${suffix}`;
                suffix += 1;
            }

            const result = await dispatch(createVehicleThunk({ ...data, slug, status: 'available' })).unwrap();
            toast.success('Veículo criado com sucesso');
            return result;
        } catch (err) {
            console.error('Error creating vehicle:', err);
            toast.error('Erro ao criar veículo');
            throw err;
        }
    }, [dispatch, existingVehicles]);

    const updateVehicle = useCallback(async ({ id, data }: { id: string; data: any }) => {
        try {
            const result = await dispatch(updateVehicleThunk({ id, updates: data })).unwrap();
            toast.success('Veículo atualizado com sucesso');
            return result;
        } catch (err) {
            console.error('Error updating vehicle:', err);
            toast.error('Erro ao atualizar veículo');
            throw err;
        }
    }, [dispatch]);

    return { createVehicle, updateVehicle };
}
