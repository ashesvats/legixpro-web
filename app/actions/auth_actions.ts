'use server';

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

type LoginSuccess = {
  success: true;
  roles: string[];
  permissions: string[];
};

type LoginFailure = {
  success: false;
  error: string;
};

export type LoginActionResponse = LoginSuccess | LoginFailure;

const GENERIC_LOGIN_ERROR: LoginFailure = {
  success: false,
  error: "Invalid credentials",
};

export async function login(formData: FormData): Promise<LoginActionResponse> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return GENERIC_LOGIN_ERROR;
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      userRoles: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return GENERIC_LOGIN_ERROR;
  }

  const passwordOk = await verifyPassword(password, user.passwordHash);
  if (!passwordOk) {
    return GENERIC_LOGIN_ERROR;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);

  const session = await prisma.session.create({
    data: {
      userId: user.id,
      expiresAt,
      lastActivityAt: now,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, session.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  const permissions = user.userRoles.flatMap((userRole) =>
    userRole.role.permissions.map((rolePermission) => rolePermission.permission.name),
  );

  const uniquePermissions = [...new Set(permissions)];
  const roles = [...new Set(user.userRoles.map((userRole) => userRole.role.name))];

  try {
    await prisma.userActivityLog.create({
      data: {
        actorUserId: user.id,
        action: "auth.login.success",
        entityType: "session",
        entityId: session.id,
        metadata: {
          email,
          roleCount: roles.length,
          permissionCount: uniquePermissions.length,
        },
      },
    });
  } catch (error) {
    console.error("Failed to write login activity log", error);
  }

  revalidatePath("/");

  return {
    success: true,
    roles,
    permissions: uniquePermissions,
  };
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionId) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      select: { userId: true },
    });

    if (session?.userId) {
      try {
        await prisma.userActivityLog.create({
          data: {
            actorUserId: session.userId,
            action: "auth.logout",
            entityType: "session",
            entityId: sessionId,
          },
        });
      } catch (error) {
        console.error("Failed to write logout activity log", error);
      }
    }

    await prisma.session.deleteMany({ where: { id: sessionId } });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
  revalidatePath("/");
  
  redirect("/login");
}
