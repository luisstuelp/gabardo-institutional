/**
 * Users API endpoint module.
 * Manage user profiles and roles.
 */
import { getApiClient } from '../client';
import { createLogger } from '@/lib/logger';
import type { UserProfile, AppRole } from '@/types/database';
import type { ApiResponse } from '@/types/api';

const logger = createLogger('UsersAPI');

export interface AdminUser extends UserProfile {
    role: AppRole;
}

/** GET /users — Get all users with their roles */
export async function getUsers(): Promise<ApiResponse<AdminUser[]>> {
    const client = getApiClient();
    logger.info('Fetching users');

    return client.query<AdminUser[]>('getUsers', async () => {
        const response = await fetch('/api/admin/users', { cache: 'no-store' });
        const result = (await response.json().catch(() => ({}))) as {
            users?: Array<{
                id: string;
                email: string | null;
                phone: string | null;
                created_at: string | null;
                role: 'admin' | 'user';
            }>;
            error?: string;
        };

        if (!response.ok) {
            return {
                data: null,
                error: { message: result.error ?? 'Não foi possível carregar os usuários.', code: String(response.status) },
            };
        }

        const adminUsers: AdminUser[] = (result.users ?? []).map((user) => ({
            id: user.id,
            user_id: user.id,
            full_name: null,
            phone: user.phone,
            email: user.email,
            avatar_url: null,
            created_at: user.created_at ?? '',
            updated_at: user.created_at ?? '',
            role: user.role as AppRole,
        }));

        return { data: adminUsers, error: null };
    });
}

/** PATCH /users/:id/role — Update user role */
export async function updateUserRole(userId: string, role: AppRole): Promise<ApiResponse<void>> {
    const client = getApiClient();
    logger.info('Updating user role', { userId, role });

    return client.query<void>('updateUserRole', async () => {
        const response = await fetch('/api/admin/trucks/users/role', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, role }),
        });
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        return {
            data: null,
            error: response.ok ? null : { message: result.error ?? 'Não foi possível atualizar o cargo.', code: String(response.status) },
        };
    });
}
