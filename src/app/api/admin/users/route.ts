import { NextRequest, NextResponse } from 'next/server';

import { requireAdminSession } from '@/lib/adminAccess';
import { extractClientIp, logAdminAction } from '@/lib/adminAudit';
import { createServerTrucksSupabaseClient, hashTrucksPassword, markTrucksAccountAsAdmin } from '@/lib/trucksUserAuth';
import { hasAdminRole, withAdminRole } from '@/lib/adminRole';

const MAX_USERS_PER_PAGE = 500;

type AdminUserSummary = {
  id: string;
  email: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  confirmed_at: string | null;
  phone: string | null;
  role: 'admin' | 'user';
};

type UpdateRolePayload = {
  action?: 'update-role';
  userId?: string;
  role?: 'admin' | 'user';
};

type CreateUserPayload = {
  action: 'create-user';
  email?: string;
  password?: string;
  role?: 'admin' | 'user';
};

function buildErrorResponse(status: number, message: string, details?: string) {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status });
}

type SupabaseClientFromContext = ReturnType<typeof requireAdminSession> extends Promise<infer T>
  ? T extends { supabase: infer Client }
    ? Client
    : never
  : never;

type AdminIdsResult = { adminIds: Set<string> } | { error: { message: string } };

async function getAdminIds(supabase: SupabaseClientFromContext): Promise<AdminIdsResult> {
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: MAX_USERS_PER_PAGE });

  if (error) {
    return { error: { message: error.message ?? 'Erro desconhecido' } };
  }

  const adminIds = new Set<string>();

  for (const user of data.users ?? []) {
    if (hasAdminRole(user.app_metadata)) {
      adminIds.add(user.id);
    }
  }

  return { adminIds };
}

export async function GET(request: NextRequest) {
  const adminContext = await requireAdminSession();

  if ('error' in adminContext) {
    return buildErrorResponse(adminContext.error.status, adminContext.error.message, adminContext.error.details);
  }

  const {
    supabase,
    session: { userId: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
  } = adminContext;

  const searchParams = new URL(request.url).searchParams;
  const roleFilter = searchParams.get('role');
  const searchTerm = searchParams.get('search')?.trim().toLowerCase() ?? '';

  const { data: usersData, error: usersError } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: MAX_USERS_PER_PAGE,
  });

  if (usersError) {
    return buildErrorResponse(500, 'Não foi possível listar os usuários.', usersError.message);
  }

  const shapedUsers: AdminUserSummary[] = (usersData?.users ?? []).map((user) => ({
    id: user.id,
    email: user.email ?? null,
    created_at: user.created_at ?? null,
    last_sign_in_at: user.last_sign_in_at ?? null,
    confirmed_at: user.confirmed_at ?? null,
    phone: user.phone ?? null,
    role: hasAdminRole(user.app_metadata) ? 'admin' : 'user',
  }));

  let filteredUsers = shapedUsers;

  if (roleFilter === 'admin' || roleFilter === 'user') {
    filteredUsers = filteredUsers.filter((user) => user.role === roleFilter);
  }

  if (searchTerm) {
    filteredUsers = filteredUsers.filter((user) => {
      const haystack = [user.email ?? '', user.phone ?? '', user.id].map((value) => value.toLowerCase());
      return haystack.some((value) => value.includes(searchTerm));
    });
  }

  const adminCount = shapedUsers.filter((user) => user.role === 'admin').length;

  const response = NextResponse.json({
    users: filteredUsers,
    summary: {
      total: shapedUsers.length,
      admins: adminCount,
      currentAdminId,
      retrievedAt: new Date().toISOString(),
    },
  });

  await logAdminAction({
    supabase,
    actor: { id: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
    action: 'admin.users.list',
    description: 'Listagem de usuários administrativos',
    route: '/api/admin/users',
    method: 'GET',
    metadata: {
      roleFilter: roleFilter ?? 'all',
      search: searchTerm || null,
      totalReturned: filteredUsers.length,
    },
    ipAddress: extractClientIp(request.headers),
    userAgent: request.headers.get('user-agent'),
  });

  return response;
}

export async function POST(request: NextRequest) {
  const adminContext = await requireAdminSession();

  if ('error' in adminContext) {
    return buildErrorResponse(adminContext.error.status, adminContext.error.message, adminContext.error.details);
  }

  const {
    supabase,
    session: { userId: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
  } = adminContext;

  const body = (await request.json().catch(() => null)) as (UpdateRolePayload | CreateUserPayload | null);

  if (!body || typeof body !== 'object') {
    return buildErrorResponse(400, 'Payload inválido.');
  }

  if (body.action === 'create-user') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = body.role === 'user' ? 'user' : 'admin';

    if (!email) {
      return buildErrorResponse(400, 'Informe um e-mail válido para o novo usuário.');
    }

    if (password.length < 8) {
      return buildErrorResponse(422, 'A senha deve possuir pelo menos 8 caracteres.');
    }

    if (role === 'user') {
      const trucksSupabase = createServerTrucksSupabaseClient();
      const { data: existingTrucksAccount, error: existingTrucksAccountError } = await trucksSupabase
        .from('users')
        .select('id')
        .eq('email', email)
        .maybeSingle();
      if (existingTrucksAccountError) {
        return buildErrorResponse(500, 'Não foi possível verificar as contas do módulo de caminhões.', existingTrucksAccountError.message);
      }
      if (existingTrucksAccount) {
        return buildErrorResponse(409, 'Já existe uma conta com este e-mail.');
      }
    }

    const { data: createUserData, error: createUserError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: withAdminRole({}, role),
    });

    if (createUserError) {
      const status = createUserError.status ?? 500;
      return buildErrorResponse(status === 0 ? 500 : status, createUserError.message ?? 'Não foi possível criar o usuário.');
    }

    const user = createUserData?.user;

    if (!user) {
      return buildErrorResponse(500, 'Usuário não retornado pelo Supabase.');
    }

    if (role === 'admin') {
      try {
        const accountRoleError = await markTrucksAccountAsAdmin(user.id, email);
        if (accountRoleError) throw new Error(accountRoleError);

        const trucksSupabase = createServerTrucksSupabaseClient();
        const { error: trucksRoleError } = await trucksSupabase
          .from('user_roles')
          .upsert({ user_id: user.id, role: 'admin' }, { onConflict: 'user_id,role' });
        if (trucksRoleError) throw trucksRoleError;
      } catch (error) {
        console.error('Usuário Auth criado; falha na sincronização opcional com trucks', error);
      }
    } else {
      const trucksSupabase = createServerTrucksSupabaseClient();
      const { error: localUserError } = await trucksSupabase.from('users').upsert({
        id: user.id,
        email,
        password_hash: await hashTrucksPassword(password),
        is_admin: false,
        is_active: true,
      }, { onConflict: 'id' });

      if (localUserError) {
        return buildErrorResponse(500, 'Usuário criado, mas não foi possível registrar a conta de caminhões.', localUserError.message);
      }
    }

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        role,
      },
    });
    await logAdminAction({
      supabase,
      actor: { id: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
      action: 'admin.users.create',
      description: 'Criação de usuário administrativo via painel',
      route: '/api/admin/users',
      method: 'POST',
      entity: { type: 'user', id: user.id },
      metadata: {
        email,
        role,
      },
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get('user-agent'),
    });

    return response;
  }

  const payload = body as UpdateRolePayload;

  if (typeof payload.userId !== 'string' || (payload.role !== 'admin' && payload.role !== 'user')) {
    return buildErrorResponse(400, 'Payload inválido. Informe userId e role (admin|user).');
  }

  const targetUserId = payload.userId;
  const targetRole = payload.role;

  if (targetUserId === currentAdminId && targetRole !== 'admin') {
    return buildErrorResponse(400, 'Você não pode remover seu próprio acesso de administrador enquanto estiver conectado.');
  }

  const adminsResult = await getAdminIds(supabase);

  if ('error' in adminsResult) {
    const { message = 'Erro desconhecido' } = adminsResult.error ?? {};
    return buildErrorResponse(500, 'Não foi possível validar as permissões atuais.', message);
  }

  const { adminIds } = adminsResult;

  const isTargetAdmin = adminIds.has(targetUserId);

  if (targetRole === 'user' && isTargetAdmin) {
    if (adminIds.size <= 1) {
      return buildErrorResponse(400, 'Não é possível remover o último administrador do sistema.');
    }
  }

  const { data: targetAuthUser, error: targetAuthUserError } = await supabase.auth.admin.getUserById(targetUserId);
  if (targetAuthUserError || !targetAuthUser.user) {
    return buildErrorResponse(404, 'Não foi possível localizar o usuário no Supabase Auth.');
  }

  const { error: metadataError } = await supabase.auth.admin.updateUserById(targetUserId, {
    app_metadata: withAdminRole(targetAuthUser.user.app_metadata, targetRole),
  });
  if (metadataError) {
    return buildErrorResponse(500, 'Não foi possível atualizar a permissão no Supabase Auth.', metadataError.message);
  }

  if (targetRole === 'admin') {
    try {
      const accountRoleError = await markTrucksAccountAsAdmin(targetUserId, targetAuthUser.user.email ?? '');
      if (accountRoleError) throw new Error(accountRoleError);

      const trucksSupabase = createServerTrucksSupabaseClient();
      const { error: trucksRoleError } = await trucksSupabase
        .from('user_roles')
        .upsert({ user_id: targetUserId, role: 'admin' }, { onConflict: 'user_id,role' });
      if (trucksRoleError) throw trucksRoleError;
    } catch (error) {
      console.error('Permissão concedida no Supabase Auth; falha na sincronização opcional com trucks', error);
    }
  } else {
    const { error: legacyRoleError } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', targetUserId);
    if (legacyRoleError) {
      return buildErrorResponse(500, 'Acesso do Supabase Auth removido, mas não foi possível limpar o papel legado.', legacyRoleError.message);
    }

    const trucksSupabase = createServerTrucksSupabaseClient();
    await trucksSupabase.from('user_roles').delete().eq('user_id', targetUserId).eq('role', 'admin');
    const { error: accountRoleError } = await trucksSupabase.from('users').update({ is_admin: false }).eq('id', targetUserId);
    if (accountRoleError) {
      return buildErrorResponse(500, 'Não foi possível reativar a conta comum do usuário.', accountRoleError.message);
    }
  }

  const response = NextResponse.json({
    success: true,
    userId: targetUserId,
    role: targetRole,
  });

  await logAdminAction({
    supabase,
    actor: { id: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
    action: 'admin.users.role.update',
    description: 'Atualização de permissão administrativa',
    route: '/api/admin/users',
    method: 'POST',
    entity: { type: 'user', id: targetUserId },
    metadata: {
      newRole: targetRole,
    },
    ipAddress: extractClientIp(request.headers),
    userAgent: request.headers.get('user-agent'),
  });

  return response;
}

export async function DELETE(request: NextRequest) {
  const adminContext = await requireAdminSession();

  if ('error' in adminContext) {
    return buildErrorResponse(adminContext.error.status, adminContext.error.message, adminContext.error.details);
  }

  const {
    supabase,
    session: { userId: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
  } = adminContext;

  const payload: { userId?: string } | null = await request
    .json()
    .catch(() => null);

  if (!payload || typeof payload.userId !== 'string') {
    return buildErrorResponse(400, 'Payload inválido. Informe o userId do usuário a ser excluído.');
  }

  const targetUserId = payload.userId;

  if (targetUserId === currentAdminId) {
    return buildErrorResponse(400, 'Você não pode excluir o próprio usuário enquanto estiver conectado.');
  }

  const adminsResult = await getAdminIds(supabase);

  if ('error' in adminsResult) {
    return buildErrorResponse(500, 'Não foi possível validar as permissões atuais.', adminsResult.error.message);
  }

  const { adminIds } = adminsResult;
  const isTargetAdmin = adminIds.has(targetUserId);

  if (isTargetAdmin && adminIds.size <= 1) {
    return buildErrorResponse(400, 'Não é possível excluir o último usuário com permissão de administrador.');
  }

  const trucksSupabase = createServerTrucksSupabaseClient();
  await trucksSupabase.from('user_roles').delete().eq('user_id', targetUserId);

  const { error: removeLegacyRoleError } = await supabase.from('user_roles').delete().eq('user_id', targetUserId);
  if (removeLegacyRoleError) {
    return buildErrorResponse(500, 'Não foi possível remover o papel legado antes de excluir o usuário.', removeLegacyRoleError.message);
  }

  const { error: removeTrucksUserError } = await trucksSupabase.from('users').delete().eq('id', targetUserId);
  if (removeTrucksUserError) {
    return buildErrorResponse(500, 'Não foi possível remover a conta do módulo de caminhões.', removeTrucksUserError.message);
  }

  const { error: deleteUserError } = await supabase.auth.admin.deleteUser(targetUserId);

  if (deleteUserError) {
    return buildErrorResponse(500, 'Não foi possível excluir o usuário.', deleteUserError.message);
  }

  const response = NextResponse.json({ success: true, userId: targetUserId });

  await logAdminAction({
    supabase,
    actor: { id: currentAdminId, email: currentAdminEmail, role: currentAdminRole },
    action: 'admin.users.delete',
    description: 'Exclusão de usuário administrativo',
    route: '/api/admin/users',
    method: 'DELETE',
    entity: { type: 'user', id: targetUserId },
    ipAddress: extractClientIp(request.headers),
    userAgent: request.headers.get('user-agent'),
  });

  return response;
}
