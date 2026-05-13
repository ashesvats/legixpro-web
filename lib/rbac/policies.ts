export type AccessPolicy = {
  anyRoles?: string[];
  anyPermissions?: string[];
  allPermissions?: string[];
};

export const ACCESS_POLICIES = {
  pages: {
    dashboard: {},
    template: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    users: {
      anyPermissions: ['users:view', 'users:manage'],
    },
  },
  actions: {
    usersRead: {
      anyPermissions: ['users:view', 'users:manage'],
    },
    usersWrite: {
      anyPermissions: ['users:manage', 'users:create', 'users:update', 'users:deactivate'],
    },
    transferMoney: {
      allPermissions: ['transactions:create'],
    },
    templatesRead: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    templatesWrite: {
      anyPermissions: ['templates:manage'],
    },
  },
} as const satisfies {
  pages: Record<string, AccessPolicy>;
  actions: Record<string, AccessPolicy>;
};