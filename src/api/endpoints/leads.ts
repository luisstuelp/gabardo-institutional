/**
 * Leads API endpoint module.
 * RESTful interface for lead/proposal operations.
 */
import { getApiClient } from '../client';
import { createLogger } from '@/lib/logger';
import type { Lead } from '@/types/database';
import type { LeadWithVehicle, AdminLead } from '@/types/vehicles';
import type { ApiResponse } from '@/types/api';

const logger = createLogger('LeadsAPI');

/** POST /leads — Create a new lead (contact request) */
export async function createLead(
    lead: Omit<Lead, 'id' | 'created_at' | 'updated_at'>
): Promise<ApiResponse<Lead>> {
    const client = getApiClient();
    logger.info('Creating lead', { name: lead.name, vehicleId: lead.vehicle_id });

    return client.query<Lead>('createLead', async () => {
        const supabase = client.getSupabaseClient();
        const { data, error } = await supabase
            .from('leads')
            .insert(lead)
            .select()
            .single();

        return { data: data as Lead | null, error };
    });
}

/** GET /leads/user/:userId — Get leads for a specific user (proposals) */
export async function getUserLeads(userId: string): Promise<ApiResponse<LeadWithVehicle[]>> {
    const client = getApiClient();
    logger.info('Fetching user leads', { userId });

    return client.query<LeadWithVehicle[]>('getUserLeads', async () => {
        void userId; // Ownership is resolved from the secure trucks-user session cookie.
        const response = await fetch('/api/trucks/proposals', { cache: 'no-store' });
        const result = (await response.json().catch(() => ({}))) as { proposals?: LeadWithVehicle[]; error?: string };
        return {
            data: response.ok ? result.proposals ?? [] : null,
            error: response.ok ? null : { message: result.error ?? 'Não foi possível carregar as propostas.', code: String(response.status) },
        };
    });
}

/** GET /leads (admin) — Get all leads with vehicle info */
export async function getAdminLeads(): Promise<ApiResponse<AdminLead[]>> {
    const client = getApiClient();
    logger.info('Fetching admin leads');

    return client.query<AdminLead[]>('getAdminLeads', async () => {
        const response = await fetch('/api/trucks/admin/leads', { cache: 'no-store' });
        const result = (await response.json().catch(() => ({}))) as { leads?: AdminLead[]; error?: string };
        return {
            data: response.ok ? result.leads ?? [] : null,
            error: response.ok ? null : { message: result.error ?? 'Não foi possível carregar as propostas.', code: String(response.status) },
        };
    });
}

/** PATCH /leads/:id/status — Update lead status (admin) */
export async function updateLeadStatus(
    id: string,
    status: string
): Promise<ApiResponse<Lead>> {
    const client = getApiClient();
    logger.info('Updating lead status', { id, status });

    return client.query<Lead>('updateLeadStatus', async () => {
        const response = await fetch('/api/trucks/admin/leads', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, status }),
        });
        const result = (await response.json().catch(() => ({}))) as { lead?: Lead; error?: string };
        return {
            data: response.ok ? result.lead ?? null : null,
            error: response.ok ? null : { message: result.error ?? 'Não foi possível atualizar a proposta.', code: String(response.status) },
        };
    });
}
