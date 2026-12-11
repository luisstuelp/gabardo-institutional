export const ADMIN_ROLE_METADATA_KEY = 'gabardo_admin_role';

export type AdminRoleMetadata = Record<string, unknown>;

export function hasAdminRole(metadata: AdminRoleMetadata | null | undefined): boolean {
  return metadata?.[ADMIN_ROLE_METADATA_KEY] === 'admin';
}

export function withAdminRole(
  metadata: AdminRoleMetadata | null | undefined,
  role: 'admin' | 'user',
): AdminRoleMetadata {
  return {
    ...(metadata ?? {}),
    [ADMIN_ROLE_METADATA_KEY]: role,
  };
}
