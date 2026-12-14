/**
 * Vehicles Redux slice.
 * Manages vehicle listing state: items, filters, sorting, pagination.
 */
import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { vehiclesApi } from '@/api';
import { createLogger } from '@/lib/logger';
import type { VehiclesState } from '@/types/vehicles';
import type { ListingType, Vehicle, VehicleFilters } from '@/types/database';
import { getVehicleIdentityKey } from '@/lib/vehicle-routing';

const logger = createLogger('VehiclesSlice');

const initialState: VehiclesState = {
    items: [],
    selectedVehicle: null,
    selectedVehicleRequestId: null,
    selectedVehicleQueryKey: null,
    isLoadingSelectedVehicle: false,
    selectedVehicleError: null,
    filters: {},
    sortBy: 'recent',
    isLoading: false,
    error: null,
    totalCount: 0,
    currentPage: 0,
    publicItems: [],
    publicPage: 0,
    publicListVersion: 0,
    hasMore: true,
    isLoadingMore: false,
};

function invalidatePublicVehicleList(state: VehiclesState) {
    state.publicItems = [];
    state.publicPage = 0;
    state.hasMore = true;
    state.publicListVersion += 1;
}

function isSameVehicle(
    left: Pick<Vehicle, 'id' | 'listing_type'>,
    right: Pick<Vehicle, 'id' | 'listing_type'>
): boolean {
    return left.id === right.id
        && (left.listing_type ?? 'truck') === (right.listing_type ?? 'truck');
}

/** Async thunk: Fetch vehicles with filters */
export const fetchVehicles = createAsyncThunk(
    'vehicles/fetchVehicles',
    async (
        { filters, sortBy, page, includeUnavailable }: { filters?: VehicleFilters; sortBy?: string; page?: number; includeUnavailable?: boolean },
        { rejectWithValue }
    ) => {
        logger.info('Dispatching fetchVehicles', { filters, sortBy, page });
        const result = await vehiclesApi.getVehicles(filters, sortBy, page, includeUnavailable);
        if (result.error) {
            return rejectWithValue(result.error.message);
        }
        if (!result.data) {
            return rejectWithValue('Nenhum veiculo encontrado.');
        }
        return result.data;
    }
);

/** Async thunk: Fetch public vehicles (infinite scroll) */
export const fetchPublicVehicles = createAsyncThunk(
    'vehicles/fetchPublic',
    async (
        { filters, sortBy, page }: { filters?: VehicleFilters; sortBy?: string; page: number },
        { rejectWithValue }
    ) => {
        logger.info('Dispatching fetchPublicVehicles', { filters, sortBy, page });
        const result = await vehiclesApi.getVehicles(filters, sortBy, page);
        if (result.error) {
            return rejectWithValue(result.error.message);
        }
        if (!result.data) {
            return rejectWithValue('Nenhum veiculo encontrado.');
        }
        return { ...result.data, page };
    }
);

/** Async thunk: Fetch a single vehicle by slug */
export const fetchVehicleBySlug = createAsyncThunk(
    'vehicles/fetchBySlug',
    async ({ slug, listingType }: { slug: string; listingType?: ListingType }, { rejectWithValue }) => {
        logger.info('Dispatching fetchVehicleBySlug', { slug, listingType });
        const result = await vehiclesApi.getVehicleBySlug(slug, listingType);
        if (result.error) {
            return rejectWithValue(result.error.message);
        }
        return result.data;
    }
);

/** Async thunk: Fetch a single vehicle by ID */
export const fetchVehicleById = createAsyncThunk(
    'vehicles/fetchById',
    async ({ id, listingType }: { id: string; listingType?: ListingType }, { rejectWithValue }) => {
        logger.info('Dispatching fetchVehicleById', { id, listingType });
        const result = await vehiclesApi.getVehicleById(id, listingType);
        if (result.error) {
            return rejectWithValue(result.error.message);
        }
        return result.data;
    }
);

/** Async thunk: Create a vehicle (admin) */
export const createVehicle = createAsyncThunk(
    'vehicles/create',
    async (vehicle: Partial<Vehicle>, { rejectWithValue }) => {
        logger.info('Dispatching createVehicle');
        const result = await vehiclesApi.createVehicle(vehicle);
        if (result.error) return rejectWithValue(result.error.message);
        return result.data;
    }
);

/** Async thunk: Update a vehicle (admin) */
export const updateVehicle = createAsyncThunk(
    'vehicles/update',
    async ({ id, updates }: { id: string; updates: Partial<Vehicle> }, { rejectWithValue }) => {
        logger.info('Dispatching updateVehicle', { id });
        const result = await vehiclesApi.updateVehicle(id, updates);
        if (result.error) return rejectWithValue(result.error.message);
        return result.data;
    }
);

/** Async thunk: Delete a vehicle (admin) */
export const deleteVehicle = createAsyncThunk(
    'vehicles/delete',
    async ({ id, listingType }: { id: string; listingType?: Vehicle['listing_type'] }, { rejectWithValue }) => {
        logger.info('Dispatching deleteVehicle', { id });
        const result = await vehiclesApi.deleteVehicle(id, listingType);
        if (result.error) return rejectWithValue(result.error.message);
            return { id, listingType };
    }
);

const vehiclesSlice = createSlice({
    name: 'vehicles',
    initialState,
    reducers: {
        setFilters(state, action: PayloadAction<VehicleFilters>) {
            state.filters = action.payload;
            state.currentPage = 0;
        },
        setSortBy(state, action: PayloadAction<string>) {
            state.sortBy = action.payload;
            state.currentPage = 0;
        },
        setPage(state, action: PayloadAction<number>) {
            state.currentPage = action.payload;
        },
        resetPublicList(state) {
            state.publicItems = [];
            state.publicPage = 0;
            state.hasMore = true;
        },
        clearSelectedVehicle(state) {
            state.selectedVehicle = null;
            state.selectedVehicleRequestId = null;
            state.selectedVehicleQueryKey = null;
            state.isLoadingSelectedVehicle = false;
            state.selectedVehicleError = null;
        },
        clearError(state) {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // fetchVehicles
        builder
            .addCase(fetchVehicles.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(fetchVehicles.fulfilled, (state, action) => {
                state.isLoading = false;
                if (action.payload) {
                    state.items = action.payload.vehicles;
                    state.totalCount = action.payload.totalCount;
                }
            })
            .addCase(fetchVehicles.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload as string;
            });

        // fetchPublicVehicles
        builder
            .addCase(fetchPublicVehicles.pending, (state, action) => {
                if (action.meta.arg.page === 0) {
                    state.isLoading = true;
                } else {
                    state.isLoadingMore = true;
                }
                state.error = null;
            })
            .addCase(fetchPublicVehicles.fulfilled, (state, action) => {
                state.isLoading = false;
                state.isLoadingMore = false;
                if (action.payload) {
                    const newVehicles = action.payload.vehicles;
                    if (action.payload.page === 0) {
                        state.publicItems = newVehicles;
                    } else {
                        // Append uniquely
                        const existingIds = new Set(state.publicItems.map(getVehicleIdentityKey));
                        const uniqueNew = newVehicles.filter((vehicle) => !existingIds.has(getVehicleIdentityKey(vehicle)));
                        state.publicItems = [...state.publicItems, ...uniqueNew];
                    }

                    state.publicPage = action.payload.page;
                    state.totalCount = action.payload.totalCount;
                    // Check if more
                    state.hasMore = action.payload.nextPage !== null;
                }
            })
            .addCase(fetchPublicVehicles.rejected, (state, action) => {
                state.isLoading = false;
                state.isLoadingMore = false;
                state.error = action.payload as string;
            });

        // fetchVehicleBySlug
        builder
            .addCase(fetchVehicleBySlug.pending, (state, action) => {
                state.isLoading = true;
                state.error = null;
                state.selectedVehicle = null;
                state.selectedVehicleRequestId = action.meta.requestId;
                state.selectedVehicleQueryKey = `slug:${action.meta.arg.listingType ?? '*'}:${action.meta.arg.slug}`;
                state.isLoadingSelectedVehicle = true;
                state.selectedVehicleError = null;
            })
            .addCase(fetchVehicleBySlug.fulfilled, (state, action) => {
                state.isLoading = false;
                if (state.selectedVehicleRequestId === action.meta.requestId) {
                    state.selectedVehicle = action.payload ?? null;
                    state.selectedVehicleRequestId = null;
                    state.isLoadingSelectedVehicle = false;
                    state.selectedVehicleError = null;
                }
            })
            .addCase(fetchVehicleBySlug.rejected, (state, action) => {
                state.isLoading = false;
                if (state.selectedVehicleRequestId === action.meta.requestId) {
                    state.selectedVehicleRequestId = null;
                    state.isLoadingSelectedVehicle = false;
                    state.error = action.payload as string;
                    state.selectedVehicleError = typeof action.payload === 'string'
                        ? action.payload
                        : action.error.message || 'Falha ao carregar o veículo.';
                }
            });

        // fetchVehicleById
        builder
            .addCase(fetchVehicleById.pending, (state, action) => {
                state.isLoading = true;
                state.error = null;
                state.selectedVehicle = null;
                state.selectedVehicleRequestId = action.meta.requestId;
                state.selectedVehicleQueryKey = `id:${action.meta.arg.listingType ?? '*'}:${action.meta.arg.id}`;
                state.isLoadingSelectedVehicle = true;
                state.selectedVehicleError = null;
            })
            .addCase(fetchVehicleById.fulfilled, (state, action) => {
                state.isLoading = false;
                if (state.selectedVehicleRequestId === action.meta.requestId) {
                    state.selectedVehicle = action.payload ?? null;
                    state.selectedVehicleRequestId = null;
                    state.isLoadingSelectedVehicle = false;
                    state.selectedVehicleError = null;
                }
            })
            .addCase(fetchVehicleById.rejected, (state, action) => {
                state.isLoading = false;
                if (state.selectedVehicleRequestId === action.meta.requestId) {
                    state.selectedVehicleRequestId = null;
                    state.isLoadingSelectedVehicle = false;
                    state.error = action.payload as string;
                    state.selectedVehicleError = typeof action.payload === 'string'
                        ? action.payload
                        : action.error.message || 'Falha ao carregar o veículo.';
                }
            });

        // createVehicle
        builder.addCase(createVehicle.fulfilled, (state, action) => {
            if (action.payload) {
                state.items.unshift(action.payload);
                state.totalCount += 1;
                invalidatePublicVehicleList(state);
            }
        });

        // updateVehicle
        builder.addCase(updateVehicle.fulfilled, (state, action) => {
            if (action.payload) {
                const index = state.items.findIndex((vehicle) => isSameVehicle(vehicle, action.payload!));
                if (index !== -1) {
                    state.items[index] = action.payload;
                }
                if (state.selectedVehicle && isSameVehicle(state.selectedVehicle, action.payload)) {
                    state.selectedVehicle = action.payload;
                }
                if (state.selectedVehicleQueryKey === `id:${action.payload.listing_type ?? 'truck'}:${action.payload.id}`) {
                    state.selectedVehicle = action.payload;
                    state.selectedVehicleRequestId = null;
                    state.isLoadingSelectedVehicle = false;
                    state.selectedVehicleError = null;
                }
                invalidatePublicVehicleList(state);
            }
        });

        // deleteVehicle
        builder.addCase(deleteVehicle.fulfilled, (state, action) => {
            const deletedVehicle = {
                id: action.payload.id,
                listing_type: action.payload.listingType ?? 'truck',
            };
            const wasInItems = state.items.some((vehicle) => isSameVehicle(vehicle, deletedVehicle));
            state.items = state.items.filter((vehicle) => !isSameVehicle(vehicle, deletedVehicle));
            if (state.selectedVehicle && isSameVehicle(state.selectedVehicle, deletedVehicle)) {
                state.selectedVehicle = null;
            }
            if (
                state.selectedVehicleQueryKey === `id:${deletedVehicle.listing_type}:${action.payload.id}`
                || state.selectedVehicleQueryKey === `id:*:${action.payload.id}`
            ) {
                state.selectedVehicle = null;
                state.selectedVehicleRequestId = null;
                state.isLoadingSelectedVehicle = false;
                state.selectedVehicleQueryKey = null;
                state.selectedVehicleError = null;
            }
            if (wasInItems) {
                state.totalCount = Math.max(0, state.totalCount - 1);
            }
            invalidatePublicVehicleList(state);
        });
    },
});

export const { setFilters, setSortBy, setPage, clearSelectedVehicle, clearError, resetPublicList } =
    vehiclesSlice.actions;
export default vehiclesSlice.reducer;
