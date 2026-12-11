import { createServerSupabaseClient } from '@/integrations/supabase/server';
import { readAdminSessionFromCookies, type AdminSession } from '@/lib/adminSession';
import { hasAdminRole } from '@/lib/adminRole';

type RequireAdminSessionError = {
  status: number;
  message: string;
  details?: string;
};

type RequireAdminSessionSuccess = {
  session: AdminSession;
  supabase: ReturnType<typeof createServerSupabaseClient>;
};

export type RequireAdminSessionResult = RequireAdminSessionSuccess | { error: RequireAdminSessionError };

export async function requireAdminSession(): Promise<RequireAdminSessionResult> {
  const session = await readAdminSessionFromCookies();

  if (!session) {
    return {
      error: {
        status: 401,
        message: 'Sessão administrativa inválida ou expirada.',
      },
    };
  }

  const supabase = createServerSupabaseClient();

  // Supabase Auth metadata is the only authorization source for /admin.
  const { data: authUserData, error: authUserError } = await supabase.auth.admin.getUserById(session.userId);

  if (authUserError) {
    return {
      error: {
        status: 500,
        message: 'Falha ao verificar a conta administrativa no Supabase Auth.',
        details: authUserError.message,
      },
    };
  }

  if (!authUserData.user) {
    return {
      error: {
        status: 401,
        message: 'A conta do Supabase Auth não existe mais.',
      },
    };
  }

  if (!hasAdminRole(authUserData.user.app_metadata)) {
    return {
      error: {
        status: 403,
        message: 'Usuário sem permissão de administrador.',
      },
    };
  }

  return { session, supabase };
}
