'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAccessPolicy } from '@/lib/auth';
import { hashPassword } from '@/lib/password';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type UserListItem = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  isActive: boolean;
  createdAt: Date;
  roles: { id: string; name: string }[];
};

export type RoleListItem = {
  id: string;
  name: string;
  description: string | null;
  userCount: number;
  permissions: { id: string; name: string }[];
};

export type PermissionListItem = {
  id: string;
  name: string;
  description: string | null;
};

// ─── Schemas ──────────────────────────────────────────────────────────────────

const createUserSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  roleIds: z.array(z.string().cuid()).optional(),
});

const assignRoleSchema = z.object({
  userId: z.string().cuid(),
  roleId: z.string().cuid(),
});

const removeRoleSchema = z.object({
  userId: z.string().cuid(),
  roleId: z.string().cuid(),
});

const toggleUserStatusSchema = z.object({
  userId: z.string().cuid(),
  isActive: z.boolean(),
});

const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(200).optional(),
  permissionIds: z.array(z.string().cuid()).min(1, 'Select at least one permission.'),
});

// ─── Queries ──────────────────────────────────────────────────────────────────

export async function listUsers(): Promise<UserListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersRead);

  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      isActive: true,
      createdAt: true,
      userRoles: {
        select: {
          role: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return users.map((u) => ({
    ...u,
    roles: u.userRoles.map((ur) => ur.role),
  }));
}

export async function listRoles(): Promise<RoleListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersRead);

  const roles = await prisma.role.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      permissions: {
        select: {
          permission: { select: { id: true, name: true } },
        },
      },
      _count: {
        select: {
          users: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return roles.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    userCount: r._count.users,
    permissions: r.permissions.map((rp) => rp.permission),
  }));
}

export async function listPermissions(): Promise<PermissionListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersRead);

  return prisma.permission.findMany({
    select: { id: true, name: true, description: true },
    orderBy: { name: 'asc' },
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export async function createUser(
  input: unknown
): Promise<ActionResponse<{ id: string }>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersWrite);

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { email, password, firstName, lastName, roleIds } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { success: false, error: 'A user with that email already exists.' };
  }

  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: firstName ?? null,
        lastName: lastName ?? null,
        userRoles: roleIds?.length
          ? {
              create: roleIds.map((roleId) => ({ roleId })),
            }
          : undefined,
      },
    });

    revalidatePath('/users');
    return { success: true, data: { id: user.id } };
  } catch {
    return { success: false, error: 'Failed to create user. Please try again.' };
  }
}

export async function assignRole(
  input: unknown
): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersWrite);

  const parsed = assignRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid input.' };
  }

  try {
    await prisma.userRole.create({
      data: { userId: parsed.data.userId, roleId: parsed.data.roleId },
    });
    revalidatePath('/users');
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: 'Role already assigned or not found.' };
  }
}

export async function removeRole(
  input: unknown
): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersWrite);

  const parsed = removeRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid input.' };
  }

  try {
    await prisma.userRole.delete({
      where: {
        userId_roleId: { userId: parsed.data.userId, roleId: parsed.data.roleId },
      },
    });
    revalidatePath('/users');
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: 'Could not remove role.' };
  }
}

export async function toggleUserStatus(
  input: unknown
): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersWrite);

  const parsed = toggleUserStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid input.' };
  }

  try {
    await prisma.user.update({
      where: { id: parsed.data.userId },
      data: { isActive: parsed.data.isActive },
    });
    revalidatePath('/users');
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: 'Could not update user status.' };
  }
}

export async function createRole(
  input: unknown
): Promise<ActionResponse<{ id: string }>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.usersWrite);

  const parsed = createRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  const { name, description, permissionIds } = parsed.data;

  const existing = await prisma.role.findUnique({ where: { name } });
  if (existing) {
    return { success: false, error: 'A role with that name already exists.' };
  }

  try {
    const role = await prisma.role.create({
      data: {
        name,
        description: description || null,
        permissions: {
          create: permissionIds.map((permissionId) => ({ permissionId })),
        },
      },
    });

    revalidatePath('/users');
    return { success: true, data: { id: role.id } };
  } catch {
    return { success: false, error: 'Failed to create role. Please try again.' };
  }
}
