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
    transactions: {
      anyPermissions: ['transactions:view', 'transactions:create'],
    },
    emailTemplates: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    smsTemplates: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    files: {
      anyPermissions: ['files:view', 'files:manage'],
    },
    users: {
      anyPermissions: ['users:view', 'users:manage'],
    },
    customers: {
      anyPermissions: ['customers:view', 'customers:manage'],
    },
    workflows: {
      anyPermissions: ['workflows:view', 'workflows:manage', 'workflows:approve'],
    },
  },
  actions: {
    usersRead: {
      anyPermissions: ['users:view', 'users:manage'],
    },
    usersWrite: {
      anyPermissions: ['users:manage', 'users:create', 'users:update', 'users:deactivate'],
    },
    customersRead: {
      anyPermissions: ['customers:view', 'customers:manage'],
    },
    customersWrite: {
      anyPermissions: ['customers:manage', 'customers:create', 'customers:update'],
    },
    customersImport: {
      anyPermissions: ['customers:manage', 'customers:import'],
    },
    transferMoney: {
      allPermissions: ['transactions:create'],
    },
    transactionsRead: {
      anyPermissions: ['transactions:view', 'transactions:create'],
    },
    transactionsWrite: {
      anyPermissions: ['transactions:create'],
    },
    templatesRead: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    templatesWrite: {
      anyPermissions: ['templates:manage'],
    },
    emailTemplatesRead: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    emailTemplatesWrite: {
      anyPermissions: ['templates:manage'],
    },
    smsTemplatesRead: {
      anyPermissions: ['templates:view', 'templates:manage'],
    },
    smsTemplatesWrite: {
      anyPermissions: ['templates:manage'],
    },
    filesRead: {
      anyPermissions: ['files:view', 'files:manage'],
    },
    filesUpload: {
      anyPermissions: ['files:upload', 'files:manage'],
    },
    filesDownload: {
      anyPermissions: ['files:download', 'files:manage'],
    },
    filesManage: {
      anyPermissions: ['files:manage'],
    },
    filesPermissions: {
      anyPermissions: ['files:permissions', 'files:manage'],
    },
    workflowsRead: {
      anyPermissions: ['workflows:view', 'workflows:manage', 'workflows:approve'],
    },
    workflowsWrite: {
      anyPermissions: ['workflows:manage'],
    },
    workflowsApprove: {
      anyPermissions: ['workflows:approve'],
    },
  },
} as const satisfies {
  pages: Record<string, AccessPolicy>;
  actions: Record<string, AccessPolicy>;
};
