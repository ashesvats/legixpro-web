import activityLogsData from "./activity-logs.json";
import notificationsData from "./notifications.json";
import permissionsData from "./permissions.json";
import rolesData from "./roles.json";
import usersData from "./users.json";

export type SeedPermission = {
  name: string;
  description: string;
};

export type SeedRole = {
  name: string;
  description: string;
  permissions: string[];
};

export type SeedUser = {
  email: string;
  emailEnv?: string;
  defaultPassword: string;
  passwordEnv?: string;
  firstName?: string;
  lastName?: string;
  isActive?: boolean;
  roles: string[];
};

export type SeedNotification = {
  userEmail: string;
  title: string;
  message: string;
  type: "SYSTEM" | "SECURITY" | "USER_MANAGEMENT" | "TEMPLATE" | "WORKFLOW" | "BANKING";
  channel: "IN_APP" | "EMAIL" | "SMS" | "PUSH";
  status: "PENDING" | "SENT" | "DELIVERED" | "FAILED";
  metadata?: Record<string, unknown>;
  readAt?: string;
  sentAt?: string;
};

export type SeedActivityLog = {
  actorUserEmail?: string;
  targetUserEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

export const seedData = {
  permissions: permissionsData as SeedPermission[],
  roles: rolesData as SeedRole[],
  users: usersData as SeedUser[],
  notifications: notificationsData as SeedNotification[],
  activityLogs: activityLogsData as SeedActivityLog[],
};