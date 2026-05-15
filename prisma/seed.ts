import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/password";
import { seedData, type SeedUser } from "./seed_data";

const connectionString = `${process.env.DATABASE_URL}`;
const adapter = new PrismaBetterSqlite3({ url: connectionString });
const prisma = new PrismaClient({ adapter });

function resolveSeedValue(value: string, envKey?: string): string {
  if (!envKey) {
    return value;
  }

  return process.env[envKey] ?? value;
}

async function wipeDatabase(): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.fileNodeAccessAudit.deleteMany();
    await tx.fileNodeAccessRule.deleteMany();
    await tx.fileNode.deleteMany();
    await tx.session.deleteMany();
    await tx.userActivityLog.deleteMany();
    await tx.notification.deleteMany();
    await tx.template.deleteMany();
    await tx.dataSourceConfiguration.deleteMany();
    await tx.userRole.deleteMany();
    await tx.rolePermission.deleteMany();
    await tx.permission.deleteMany();
    await tx.role.deleteMany();
    await tx.user.deleteMany();
  });
}

async function seedPermissions(): Promise<Record<string, string>> {
  const permissionIdByName: Record<string, string> = {};

  for (const permissionSeed of seedData.permissions) {
    const permission = await prisma.permission.create({
      data: {
        name: permissionSeed.name,
        description: permissionSeed.description,
      },
    });

    permissionIdByName[permission.name] = permission.id;
  }

  return permissionIdByName;
}

async function seedRoles(permissionIdByName: Record<string, string>): Promise<Record<string, string>> {
  const roleIdByName: Record<string, string> = {};

  for (const roleSeed of seedData.roles) {
    const role = await prisma.role.create({
      data: {
        name: roleSeed.name,
        description: roleSeed.description,
      },
    });

    roleIdByName[role.name] = role.id;

    for (const permissionName of roleSeed.permissions) {
      const permissionId = permissionIdByName[permissionName];
      if (!permissionId) {
        throw new Error(`Missing permission ID for ${permissionName}`);
      }

      await prisma.rolePermission.create({
        data: {
          roleId: role.id,
          permissionId,
        },
      });
    }
  }

  return roleIdByName;
}

async function seedUsers(roleIdByName: Record<string, string>): Promise<Record<string, string>> {
  const userIdByEmail: Record<string, string> = {};

  for (const userSeed of seedData.users) {
    const user = await createSeedUser(userSeed, roleIdByName);
    userIdByEmail[user.email] = user.id;
  }

  return userIdByEmail;
}

async function createSeedUser(
  userSeed: SeedUser,
  roleIdByName: Record<string, string>,
): Promise<{ id: string; email: string }> {
  const email = resolveSeedValue(userSeed.email, userSeed.emailEnv);
  const password = resolveSeedValue(userSeed.defaultPassword, userSeed.passwordEnv);
  const passwordHash = await hashPassword(password);

  const roleIds = userSeed.roles.map((roleName) => {
    const roleId = roleIdByName[roleName];
    if (!roleId) {
      throw new Error(`Missing role ID for ${roleName}`);
    }

    return roleId;
  });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: userSeed.firstName ?? null,
      lastName: userSeed.lastName ?? null,
      isActive: userSeed.isActive ?? true,
      userRoles: {
        create: roleIds.map((roleId) => ({ roleId })),
      },
    },
  });

  console.info("Seeded user", { email, roles: userSeed.roles });
  return { id: user.id, email };
}

async function seedFileCatalog(
  roleIdByName: Record<string, string>,
  userIdByEmail: Record<string, string>,
): Promise<void> {
  const adminSeed = seedData.users.find((user) => user.roles.includes('admin'));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? userIdByEmail[adminEmail] : undefined;

  const rootFolder = await prisma.fileNode.create({
    data: {
      type: 'FOLDER',
      name: 'Workspace Files',
      parentId: null,
      uploadedAt: new Date(),
      uploadedByUserId: adminUserId,
      metadata: {
        seeded: true,
        description: 'Default private file catalog root folder.',
      },
    },
  });

  const defaultRules = [
    {
      roleName: 'admin',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: true,
      canDownload: true,
      canDelete: true,
      canManage: true,
    },
    {
      roleName: 'user-admin',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: false,
      canDownload: true,
      canDelete: false,
      canManage: true,
    },
    {
      roleName: 'template-manager',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: true,
      canDownload: true,
      canDelete: false,
      canManage: true,
    },
    {
      roleName: 'banking-maker',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: true,
      canDownload: true,
      canDelete: false,
      canManage: false,
    },
    {
      roleName: 'banking-checker',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: false,
      canDownload: true,
      canDelete: false,
      canManage: false,
    },
    {
      roleName: 'banking-operations',
      effect: 'ALLOW' as const,
      canView: true,
      canUpload: false,
      canDownload: true,
      canDelete: false,
      canManage: false,
    },
  ];

  for (const rule of defaultRules) {
    const roleId = roleIdByName[rule.roleName];
    if (!roleId) {
      throw new Error(`Missing role ID for ${rule.roleName}`);
    }

    await prisma.fileNodeAccessRule.create({
      data: {
        fileNodeId: rootFolder.id,
        roleId,
        effect: rule.effect,
        canView: rule.canView,
        canUpload: rule.canUpload,
        canDownload: rule.canDownload,
        canDelete: rule.canDelete,
        canManage: rule.canManage,
      },
    });
  }
}

async function seedNotifications(userIdByEmail: Record<string, string>): Promise<void> {
  for (const notificationSeed of seedData.notifications) {
    const userId = userIdByEmail[notificationSeed.userEmail];
    if (!userId) {
      throw new Error(`Missing user ID for notification target ${notificationSeed.userEmail}`);
    }

    await prisma.notification.create({
      data: {
        userId,
        title: notificationSeed.title,
        message: notificationSeed.message,
        type: notificationSeed.type,
        channel: notificationSeed.channel,
        status: notificationSeed.status,
        metadata: notificationSeed.metadata ?? undefined,
        readAt: notificationSeed.readAt ? new Date(notificationSeed.readAt) : null,
        sentAt: notificationSeed.sentAt ? new Date(notificationSeed.sentAt) : null,
      },
    });
  }
}

async function seedUserActivityLogs(userIdByEmail: Record<string, string>): Promise<void> {
  for (const activityLogSeed of seedData.activityLogs) {
    const actorUserId = activityLogSeed.actorUserEmail
      ? userIdByEmail[activityLogSeed.actorUserEmail]
      : undefined;
    const targetUserId = activityLogSeed.targetUserEmail
      ? userIdByEmail[activityLogSeed.targetUserEmail]
      : undefined;

    if (activityLogSeed.actorUserEmail && !actorUserId) {
      throw new Error(`Missing actor user ID for ${activityLogSeed.actorUserEmail}`);
    }

    if (activityLogSeed.targetUserEmail && !targetUserId) {
      throw new Error(`Missing target user ID for ${activityLogSeed.targetUserEmail}`);
    }

    await prisma.userActivityLog.create({
      data: {
        actorUserId,
        targetUserId,
        action: activityLogSeed.action,
        entityType: activityLogSeed.entityType,
        entityId: activityLogSeed.entityId ?? null,
        metadata: activityLogSeed.metadata ?? undefined,
        ipAddress: activityLogSeed.ipAddress ?? null,
        userAgent: activityLogSeed.userAgent ?? null,
      },
    });
  }
}

async function main(): Promise<void> {
  await wipeDatabase();
  const permissionIdByName = await seedPermissions();
  const roleIdByName = await seedRoles(permissionIdByName);
  const userIdByEmail = await seedUsers(roleIdByName);
  await seedFileCatalog(roleIdByName, userIdByEmail);
  await seedNotifications(userIdByEmail);
  await seedUserActivityLogs(userIdByEmail);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Prisma seed failed", error);
    await prisma.$disconnect();
    process.exit(1);
  });
