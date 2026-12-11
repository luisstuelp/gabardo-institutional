/**
 * Tests for the Redux store slices.
 * Covers chat, theme, and UI slices with state mutations and async thunks.
 */
import { describe, it, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import chatReducer, {
    clearActiveChat,
    clearError,
    addOptimisticMessage,
} from '@/store/slices/chatSlice';
import uiReducer from '@/store/slices/uiSlice';
import vehiclesReducer, {
    createVehicle,
    deleteVehicle,
    fetchVehicleById,
    fetchPublicVehicles,
    fetchVehicleBySlug,
    updateVehicle,
} from '@/store/slices/vehiclesSlice';
import type { ChatState } from '@/types/chat';
import type { VehicleWithImages } from '@/types/database';

function makeVehicle(id: string, listing_type: VehicleWithImages['listing_type']): VehicleWithImages {
    return {
        id,
        listing_type,
        slug: id,
        title: `Vehicle ${id}`,
        brand: 'Brand',
        model: 'Model',
        year_manufacture: 2020,
        year_model: 2020,
        price: 100,
        mileage: 0,
        fuel: 'diesel',
        transmission: 'manual',
        axle_config: null,
        power: null,
        color: null,
        description: null,
        specs: null,
        fipe_code: null,
        fipe_value: null,
        is_featured: false,
        is_special_offer: false,
        is_semi_new: false,
        is_single_owner: false,
        status: 'available',
        branch_id: null,
        created_at: '',
        updated_at: '',
        images: [],
    };
}

/* ======================== Chat Slice ======================== */
describe('chatSlice', () => {
    const initialState: ChatState = {
        chats: [],
        activeChat: null,
        isLoading: false,
        isSending: false,
        error: null,
    };

    it('should return the initial state', () => {
        const result = chatReducer(undefined, { type: 'unknown' });
        expect(result).toEqual(initialState);
    });

    it('should clear the active chat', () => {
        const stateWithChat: ChatState = {
            ...initialState,
            activeChat: {
                id: '1',
                user_id: 'u1',
                title: 'Test',
                created_at: '',
                updated_at: '',
                messages: [],
            },
        };
        const result = chatReducer(stateWithChat, clearActiveChat());
        expect(result.activeChat).toBeNull();
    });

    it('should clear errors', () => {
        const stateWithError: ChatState = {
            ...initialState,
            error: 'Something went wrong',
        };
        const result = chatReducer(stateWithError, clearError());
        expect(result.error).toBeNull();
    });

    it('should add an optimistic message to active chat', () => {
        const stateWithChat: ChatState = {
            ...initialState,
            activeChat: {
                id: '1',
                user_id: 'u1',
                title: 'Chat',
                created_at: '',
                updated_at: '',
                messages: [],
            },
        };
        const message = {
            id: 'temp-1',
            chat_id: '1',
            role: 'user' as const,
            content: 'Hello',
            created_at: new Date().toISOString(),
        };
        const result = chatReducer(stateWithChat, addOptimisticMessage(message));
        expect(result.activeChat?.messages).toHaveLength(1);
        expect(result.activeChat?.messages[0].content).toBe('Hello');
    });

    it('should not add message if no active chat', () => {
        const message = {
            id: 'temp-1',
            chat_id: '1',
            role: 'user' as const,
            content: 'Hello',
            created_at: new Date().toISOString(),
        };
        const result = chatReducer(initialState, addOptimisticMessage(message));
        expect(result.activeChat).toBeNull();
    });
});

/* ======================== UI Slice ======================== */
describe('uiSlice', () => {
    it('should return a valid initial state', () => {
        const result = uiReducer(undefined, { type: 'unknown' });
        expect(result).toBeDefined();
    });
});

/* ======================== Vehicles Slice ======================== */
describe('vehiclesSlice mutation cache', () => {
    it('updates only the matching listing and invalidates the public list', () => {
        const truck = makeVehicle('same-id', 'truck');
        const genericVehicle = makeVehicle('same-id', 'vehicle');
        const updatedTruck = { ...truck, title: 'Updated truck' };
        let state = vehiclesReducer(undefined, { type: 'unknown' });
        state = vehiclesReducer(state, createVehicle.fulfilled(truck, 'create-1', truck));
        state = vehiclesReducer(state, createVehicle.fulfilled(genericVehicle, 'create-2', genericVehicle));
        state = vehiclesReducer(state, fetchPublicVehicles.fulfilled({
            vehicles: [truck, genericVehicle],
            nextPage: null,
            totalCount: 2,
            page: 0,
        }, 'public-1', { page: 0 }));
        state = vehiclesReducer(state, fetchVehicleById.pending('fetch-1', genericVehicle.id));
        state = vehiclesReducer(state, fetchVehicleById.fulfilled(genericVehicle, 'fetch-1', genericVehicle.id));

        const result = vehiclesReducer(state, updateVehicle.fulfilled(updatedTruck, 'update-2', {
            id: truck.id,
            updates: updatedTruck,
        }));

        expect(result.items.find((vehicle) => vehicle.listing_type === 'truck')?.title).toBe('Updated truck');
        expect(result.items.find((vehicle) => vehicle.listing_type === 'vehicle')?.title).toBe(genericVehicle.title);
        expect(result.selectedVehicle?.listing_type).toBe('vehicle');
        expect(result.publicItems).toEqual([]);
        expect(result.publicListVersion).toBeGreaterThan(0);
    });

    it('clears the selected deleted vehicle without removing another listing with the same ID', () => {
        const truck = makeVehicle('same-id', 'truck');
        const genericVehicle = makeVehicle('same-id', 'vehicle');
        let state = vehiclesReducer(undefined, { type: 'unknown' });
        state = vehiclesReducer(state, createVehicle.fulfilled(truck, 'create-3', truck));
        state = vehiclesReducer(state, createVehicle.fulfilled(genericVehicle, 'create-4', genericVehicle));
        state = vehiclesReducer(state, fetchPublicVehicles.fulfilled({
            vehicles: [truck, genericVehicle],
            nextPage: null,
            totalCount: 2,
            page: 0,
        }, 'public-2', { page: 0 }));
        state = vehiclesReducer(state, fetchVehicleById.pending('fetch-2', truck.id));
        state = vehiclesReducer(state, fetchVehicleById.fulfilled(truck, 'fetch-2', truck.id));

        const result = vehiclesReducer(state, deleteVehicle.fulfilled(
            { id: truck.id, listingType: 'truck' },
            'delete-1',
            { id: truck.id, listingType: 'truck' },
        ));

        expect(result.selectedVehicle).toBeNull();
        expect(result.items).toEqual([genericVehicle]);
        expect(result.publicItems).toEqual([]);
    });

    it('ignores a stale vehicle response when a newer ID is being loaded', () => {
        const firstVehicle = makeVehicle('first', 'truck');
        const secondVehicle = makeVehicle('second', 'truck');
        let state = vehiclesReducer(undefined, { type: 'unknown' });
        state = vehiclesReducer(state, fetchVehicleById.pending('request-first', firstVehicle.id));
        state = vehiclesReducer(state, fetchVehicleById.pending('request-second', secondVehicle.id));
        state = vehiclesReducer(state, fetchVehicleById.fulfilled(firstVehicle, 'request-first', firstVehicle.id));

        expect(state.selectedVehicle).toBeNull();
        expect(state.selectedVehicleQueryKey).toBe(`id:${secondVehicle.id}`);
        expect(state.isLoadingSelectedVehicle).toBe(true);

        const result = vehiclesReducer(state, fetchVehicleById.fulfilled(
            secondVehicle,
            'request-second',
            secondVehicle.id,
        ));

        expect(result.selectedVehicle).toEqual(secondVehicle);
        expect(result.isLoadingSelectedVehicle).toBe(false);
    });

    it('distinguishes a missing slug from a failed lookup', () => {
        let state = vehiclesReducer(undefined, { type: 'unknown' });
        state = vehiclesReducer(state, fetchVehicleBySlug.pending('missing-request', 'missing-slug'));
        const missingResult = vehiclesReducer(state, fetchVehicleBySlug.fulfilled(
            null,
            'missing-request',
            'missing-slug',
        ));

        expect(missingResult.selectedVehicle).toBeNull();
        expect(missingResult.isLoadingSelectedVehicle).toBe(false);
        expect(missingResult.selectedVehicleError).toBeNull();

        state = vehiclesReducer(state, fetchVehicleBySlug.pending('failed-request', 'failed-slug'));
        const failedResult = vehiclesReducer(state, fetchVehicleBySlug.rejected(
            new Error('Request failed'),
            'failed-request',
            'failed-slug',
            'Network unavailable',
        ));

        expect(failedResult.selectedVehicleError).toBe('Network unavailable');
        expect(failedResult.isLoadingSelectedVehicle).toBe(false);
    });
});

/* ======================== Store Integration ======================== */
describe('Store Integration', () => {
    it('should create a store with all slices', () => {
        const store = configureStore({
            reducer: {
                chat: chatReducer,
                ui: uiReducer,
            },
        });

        const state = store.getState();
        expect(state.chat).toBeDefined();
        expect(state.ui).toBeDefined();
    });

    it('should dispatch actions across slices', () => {
        const store = configureStore({
            reducer: {
                chat: chatReducer,
                ui: uiReducer,
            },
        });

        store.dispatch(clearError());

        expect(store.getState().chat.error).toBeNull();
    });
});
