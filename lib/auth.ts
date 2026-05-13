import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { AuthSession } from "@/lib/auth.types";
import type { AccessPolicy } from "@/lib/rbac/policies";

export const SESSION_COOKIE_NAME = "sessionId";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
const SESSION_IDLE_TIMEOUT_SECONDS = 60 * 30;
const SESSION_TOUCH_INTERVAL_SECONDS = 60 * 5;

type SessionQuery = {
  id: string;
  expiresAt: Date;
  lastActivityAt: Date;
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    userRoles: {
      role: {
        name: string;
        permissions: {
          permission: {
            name: string;
          };
        }[];
      };
    }[];
  };
};

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

function isExpiredOrIdle(session: SessionQuery, now: Date): boolean {
  if (session.expiresAt.getTime() <= now.getTime()) {
    return true;
  }

  const idleMs = now.getTime() - session.lastActivityAt.getTime();
  return idleMs > SESSION_IDLE_TIMEOUT_SECONDS * 1000;
}

async function touchSessionIfNeeded(session: SessionQuery, now: Date): Promise<void> {
  const lastTouchMs = now.getTime() - session.lastActivityAt.getTime();
  if (lastTouchMs < SESSION_TOUCH_INTERVAL_SECONDS * 1000) {
    return;
  }

  await prisma.session.update({
    where: { id: session.id },
    data: { lastActivityAt: now },
  });
}

function toAuthSession(session: SessionQuery): AuthSession {
  const permissions = session.user.userRoles.flatMap((userRole) =>
    userRole.role.permissions.map((rolePermission) => rolePermission.permission.name),
  );

  const uniquePermissions = [...new Set(permissions)];
  const roles = session.user.userRoles.map((userRole) => userRole.role.name);

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      email: session.user.email,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
    },
    roles,
    permissions: uniquePermissions,
    expiresAt: session.expiresAt,
    lastActivityAt: session.lastActivityAt,
  };
}

export async function getCurrentSession(options?: { touchSession?: boolean }): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionId) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      user: {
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
      },
    },
  });

  if (!session) {
    return null;
  }

  const now = new Date();
  if (isExpiredOrIdle(session, now)) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  if (options?.touchSession) {
    await touchSessionIfNeeded(session, now);
  }

  return toAuthSession(session);
}

export async function requireAuth(options?: { touchSession?: boolean }): Promise<AuthSession> {
  const session = await getCurrentSession({ touchSession: options?.touchSession ?? true });

  if (!session) {
    redirect("/login");
  }

  return session;
}

export async function requirePermission(permission: string): Promise<AuthSession> {
  const session = await requireAuth({ touchSession: true });

  if (!session.permissions.includes(permission)) {
    throw new ForbiddenError();
  }

  return session;
}

export async function requireRole(role: string): Promise<AuthSession> {
  const session = await requireAuth({ touchSession: true });

  if (!session.roles.includes(role)) {
    throw new ForbiddenError();
  }

  return session;
}

export async function requireAnyRole(roles: string[]): Promise<AuthSession> {
  const session = await requireAuth({ touchSession: true });

  if (roles.length === 0) {
    return session;
  }

  const hasAllowedRole = roles.some((role) => session.roles.includes(role));
  if (!hasAllowedRole) {
    throw new ForbiddenError();
  }

  return session;
}

export async function requireAllPermissions(permissions: string[]): Promise<AuthSession> {
  const session = await requireAuth({ touchSession: true });

  if (permissions.length === 0) {
    return session;
  }

  const hasAllRequiredPermissions = permissions.every((permission) =>
    session.permissions.includes(permission),
  );

  if (!hasAllRequiredPermissions) {
    throw new ForbiddenError();
  }

  return session;
}

export async function requireAccessPolicy(policy: AccessPolicy): Promise<AuthSession> {
  const session = await requireAuth({ touchSession: true });

  if (policy.anyRoles && policy.anyRoles.length > 0) {
    const hasAnyAllowedRole = policy.anyRoles.some((role) => session.roles.includes(role));
    if (!hasAnyAllowedRole) {
      throw new ForbiddenError();
    }
  }

  if (policy.anyPermissions && policy.anyPermissions.length > 0) {
    const hasAnyAllowedPermission = policy.anyPermissions.some((permission) =>
      session.permissions.includes(permission),
    );
    if (!hasAnyAllowedPermission) {
      throw new ForbiddenError();
    }
  }

  if (policy.allPermissions && policy.allPermissions.length > 0) {
    const hasAllRequiredPermissions = policy.allPermissions.every((permission) =>
      session.permissions.includes(permission),
    );
    if (!hasAllRequiredPermissions) {
      throw new ForbiddenError();
    }
  }

  return session;
}
