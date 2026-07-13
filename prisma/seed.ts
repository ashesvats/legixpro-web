import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient, type Prisma } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/password";
import type { CustomerFilterDefinition } from "../components/customers/customer-filters";
import type { TransactionFilterDefinition } from "../components/transactions/transaction-filters";
import {
  createDefaultStatementTemplateDefinition,
  serializeTemplateDefinitionForPersistence,
} from "../components/template/editor/statement-template-definition";
import { sampleTemplate } from "../components/template/editor/samples";
import { renderEmailTemplateSource } from "../lib/email-templates/render";
import type { EmailTemplateTemplateVariableDefinition } from "../lib/email-templates/variables";
import { renderSmsTemplateSource } from "../lib/sms-templates/render";
import type { SmsTemplateTemplateVariableDefinition } from "../lib/sms-templates/variables";
import { seedData, type SeedUser } from "./seed_data";
import { loadCustomerCsv, loadTransactionCsv } from "./seed_data/customers-csv";

const connectionString = `${process.env.DATABASE_URL}`;
const adapter = new PrismaBetterSqlite3({ url: connectionString });
const prisma = new PrismaClient({ adapter });

const customerLabelSeeds = [
  {
    name: "mobile-users",
    description: "Customers tagged for mobile-led servicing and campaigns.",
  },
  {
    name: "email-users",
    description: "Customers with email-first communication journeys.",
  },
  {
    name: "vip",
    description: "Premium banking customers requiring elevated servicing.",
  },
  {
    name: "new-customers",
    description: "Recently onboarded customers in the welcome journey.",
  },
  {
    name: "salary-accounts",
    description: "Customers mapped to salary or payroll banking programs.",
  },
  {
    name: "loan-leads",
    description: "Customers eligible for lending follow-up and conversion campaigns.",
  },
  {
    name: "urban-segment",
    description: "Urban banking segment used for channel-specific outreach.",
  },
  {
    name: "priority-desk",
    description: "Customers handled by priority banking and relationship teams.",
  },
] as const;

type SeedCustomerFilter = {
  name: string;
  description: string;
  definition: (labelIdByName: Record<string, string>) => CustomerFilterDefinition;
};

const customerFilterSeeds: SeedCustomerFilter[] = [
  {
    name: "Salary Accounts Ready For Mobile Alerts",
    description: "Salary account customers who have opted in for mobile communications.",
    definition: (labelIdByName) => ({
      version: 1,
      root: {
        type: "group",
        operator: "and",
        conditions: [
          {
            type: "boolean",
            field: "mobileOpted",
            operator: "is",
            value: true,
          },
          {
            type: "labels",
            operator: "hasAnyOf",
            labelIds: [labelIdByName["salary-accounts"]],
          },
        ],
      },
    }),
  },
  {
    name: "Loan Leads Ready For Assisted Follow-Up",
    description: "Loan lead customers who are open to fulfillment or assisted delivery outreach.",
    definition: (labelIdByName) => ({
      version: 1,
      root: {
        type: "group",
        operator: "and",
        conditions: [
          {
            type: "boolean",
            field: "deliveryOpted",
            operator: "is",
            value: true,
          },
          {
            type: "labels",
            operator: "hasAnyOf",
            labelIds: [labelIdByName["loan-leads"]],
          },
        ],
      },
    }),
  },
  {
    name: "Premium Omnichannel Banking Segment",
    description: "VIP or priority customers reachable on all major digital channels.",
    definition: (labelIdByName) => ({
      version: 1,
      root: {
        type: "group",
        operator: "and",
        conditions: [
          {
            type: "boolean",
            field: "mobileOpted",
            operator: "is",
            value: true,
          },
          {
            type: "boolean",
            field: "emailOpted",
            operator: "is",
            value: true,
          },
          {
            type: "boolean",
            field: "whatsappOpted",
            operator: "is",
            value: true,
          },
          {
            type: "labels",
            operator: "hasAnyOf",
            labelIds: [labelIdByName["vip"], labelIdByName["priority-desk"]],
          },
        ],
      },
    }),
  },
  {
    name: "New To Bank Customers Missing Email Consent",
    description: "Onboarding customers who still need email consent capture.",
    definition: (labelIdByName) => ({
      version: 1,
      root: {
        type: "group",
        operator: "and",
        conditions: [
          {
            type: "labels",
            operator: "hasAnyOf",
            labelIds: [labelIdByName["new-customers"]],
          },
          {
            type: "boolean",
            field: "emailOpted",
            operator: "is",
            value: false,
          },
        ],
      },
    }),
  },
  {
    name: "Urban Priority WhatsApp Outreach",
    description: "Priority urban customers available for WhatsApp-led banking journeys.",
    definition: (labelIdByName) => ({
      version: 1,
      root: {
        type: "group",
        operator: "and",
        conditions: [
          {
            type: "boolean",
            field: "whatsappOpted",
            operator: "is",
            value: true,
          },
          {
            type: "labels",
            operator: "hasAllOf",
            labelIds: [labelIdByName["priority-desk"], labelIdByName["urban-segment"]],
          },
        ],
      },
    }),
  },
];

function resolveSeedValue(value: string, envKey?: string): string {
  if (!envKey) {
    return value;
  }

  return process.env[envKey] ?? value;
}

function toJsonValue(value?: Record<string, unknown>): Prisma.InputJsonValue | undefined {
  return value as Prisma.InputJsonValue | undefined;
}

async function wipeDatabase(): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.emailLog.deleteMany();
    await tx.smsLog.deleteMany();
    await tx.communicationRunEvent.deleteMany();
    await tx.communicationRun.deleteMany();
    await tx.generatedArtifact.deleteMany();
    await tx.workflowRunStep.deleteMany();
    await tx.workflowRun.deleteMany();
    await tx.workflow.deleteMany();
    await tx.emailTemplate.deleteMany();
    await tx.smsTemplate.deleteMany();
    await tx.transaction.deleteMany();
    await tx.transactionFilter.deleteMany();
    await tx.customerLabel.deleteMany();
    await tx.customer.deleteMany();
    await tx.customerFilter.deleteMany();
    await tx.label.deleteMany();
    await tx.fileNodeAccessAudit.deleteMany();
    await tx.fileNodeAccessRule.deleteMany();
    await tx.template.deleteMany();
    await tx.fileNode.updateMany({
      data: {
        parentId: null,
      },
    });
    await tx.fileNode.deleteMany();
    await tx.session.deleteMany();
    await tx.userActivityLog.deleteMany();
    await tx.notification.deleteMany();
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

async function seedCustomerLabels(): Promise<Record<string, string>> {
  const labelIdByName: Record<string, string> = {};

  for (const labelSeed of customerLabelSeeds) {
    const label = await prisma.label.create({
      data: {
        name: labelSeed.name,
        description: labelSeed.description,
      },
    });

    labelIdByName[label.name] = label.id;
  }

  return labelIdByName;
}

async function seedCustomerFilters(
  labelIdByName: Record<string, string>,
  userIdByEmail: Record<string, string>,
): Promise<Record<string, string>> {
  const adminSeed = seedData.users.find((user) => user.roles.includes("admin"));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? userIdByEmail[adminEmail] : undefined;
  const customerFilterIdByName: Record<string, string> = {};

  for (const filterSeed of customerFilterSeeds) {
    const definition = filterSeed.definition(labelIdByName);

    const filter = await prisma.customerFilter.create({
      data: {
        name: filterSeed.name,
        description: filterSeed.description,
        definition,
        createdByUserId: adminUserId,
        updatedByUserId: adminUserId,
      },
    });

    customerFilterIdByName[filter.name] = filter.id;
  }

  const demoFilterDefinition: CustomerFilterDefinition = {
    version: 1,
    root: {
      type: "group",
      operator: "and",
      conditions: [
        {
          type: "boolean",
          field: "emailOpted",
          operator: "is",
          value: true,
        },
        {
          type: "boolean",
          field: "mobileOpted",
          operator: "is",
          value: true,
        },
        {
          type: "boolean",
          field: "deliveryOpted",
          operator: "is",
          value: true,
        },
      ],
    },
  };

  const demoFilter = await prisma.customerFilter.create({
    data: {
      name: "Demo Statement Recipients",
      description: "Customers with email, SMS, and delivery consent for the polished statement demo.",
      definition: demoFilterDefinition,
      createdByUserId: adminUserId,
      updatedByUserId: adminUserId,
    },
  });

  customerFilterIdByName[demoFilter.name] = demoFilter.id;

  return customerFilterIdByName;
}

async function seedDemoTransactionFilter(
  customerFilterIdByName: Record<string, string>,
  userIdByEmail: Record<string, string>,
): Promise<Record<string, string>> {
  const adminSeed = seedData.users.find((user) => user.roles.includes("admin"));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? userIdByEmail[adminEmail] : undefined;
  const demoCustomerFilterId = customerFilterIdByName["Demo Statement Recipients"];

  if (!demoCustomerFilterId) {
    throw new Error("Missing demo customer filter ID.");
  }

  const definition: TransactionFilterDefinition = {
    version: 1,
    transactionDate: {
      field: "transactionDate",
      operator: "between",
      value: {
        from: "2026-01-01",
        to: "2026-01-31",
      },
    },
  };

  const filter = await prisma.transactionFilter.create({
    data: {
      name: "Demo January 2026 Statement Transactions",
      description: "January 2026 transaction window for the polished current/savings statement demo.",
      customerFilterId: demoCustomerFilterId,
      definition,
      createdByUserId: adminUserId,
      updatedByUserId: adminUserId,
    },
  });

  return {
    [filter.name]: filter.id,
  };
}

async function seedDemoCommunicationTemplates(userIdByEmail: Record<string, string>): Promise<void> {
  const adminSeed = seedData.users.find((user) => user.roles.includes("admin"));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? userIdByEmail[adminEmail] : undefined;

  if (!adminUserId) {
    throw new Error("Missing admin user ID for demo communication templates.");
  }

  const statementLinkVariable: EmailTemplateTemplateVariableDefinition = {
    key: "statement_link",
    label: "Statement Link",
    type: "url",
  };
  const emailSubject = "Your current/savings statement is ready, {{customer.fullName}}";
  const emailMjml = `<mjml>
  <mj-body background-color="#f6f8fb">
    <mj-section background-color="#ffffff" border-radius="12px" padding="24px">
      <mj-column>
        <mj-text font-size="20px" font-weight="700" color="#111827">
          Current/Savings Statement Ready
        </mj-text>
        <mj-text color="#374151" font-size="15px" line-height="24px">
          Hello {{customer.firstName}}, your account statement for customer ID {{customer.uid}} is ready for review.
        </mj-text>
        <mj-button href="{{template.statement_link}}" background-color="#111827" color="#ffffff" border-radius="999px">
          View Statement
        </mj-button>
        <mj-text color="#6b7280" font-size="12px">
          This demo records dummy delivery only. No live email provider is contacted.
        </mj-text>
      </mj-column>
    </mj-section>
  </mj-body>
</mjml>`;
  const renderedEmail = await renderEmailTemplateSource({
    subject: emailSubject,
    mjml: emailMjml,
    templateVariables: [statementLinkVariable],
  });

  await prisma.emailTemplate.create({
    data: {
      name: "Demo Current/Savings Statement Email",
      subject: emailSubject,
      mjml: emailMjml,
      html: renderedEmail.html,
      variableKeys: renderedEmail.variableKeys,
      templateVariables: [statementLinkVariable],
      createdByUserId: adminUserId,
      updatedByUserId: adminUserId,
    },
  });

  const smsVariables: SmsTemplateTemplateVariableDefinition[] = [
    {
      key: "statement_link",
      label: "Statement Link",
      type: "url",
      sampleValue: "https://ledgixpro.local/statements/demo",
    },
  ];
  const smsBody = "Hi {{customer.firstName}}, your current/savings statement is ready: {{template.statement_link}}";
  const renderedSms = renderSmsTemplateSource({
    body: smsBody,
    templateVariables: smsVariables,
  });

  await prisma.smsTemplate.create({
    data: {
      name: "Demo Current/Savings Statement SMS",
      body: smsBody,
      variableKeys: renderedSms.variableKeys,
      templateVariables: smsVariables,
      createdByUserId: adminUserId,
      updatedByUserId: adminUserId,
    },
  });
}

async function seedDemoStatementTemplate(input: {
  customerFilterIdByName: Record<string, string>;
  transactionFilterIdByName: Record<string, string>;
  userIdByEmail: Record<string, string>;
}): Promise<void> {
  const adminSeed = seedData.users.find((user) => user.roles.includes("admin"));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? input.userIdByEmail[adminEmail] : undefined;
  const customerFilterId = input.customerFilterIdByName["Demo Statement Recipients"];
  const transactionFilterId = input.transactionFilterIdByName["Demo January 2026 Statement Transactions"];

  if (!adminUserId) {
    throw new Error("Missing admin user ID for demo statement template.");
  }

  if (!customerFilterId || !transactionFilterId) {
    throw new Error("Missing demo filter IDs for demo statement template.");
  }

  const definition = createDefaultStatementTemplateDefinition({
    dsl: sampleTemplate,
    storageFolderTemplate: "Generated Statements/{{customer.uid}}/{{statement.period.from}}",
    pdfPasswordTemplate: "{{customer.uid}}",
  });
  const publishedDefinition = {
    ...definition,
    audienceScope: {
      customerFilterRef: customerFilterId,
      transactionFilterRef: transactionFilterId,
    },
    dataContract: {
      ...definition.dataContract,
      statementPeriod: {
        required: true,
      },
    },
    runtime: {
      ...definition.runtime,
      requiredInputs: [
        "statement.period.from",
        "statement.period.to",
        "statement.generatedAt",
      ],
    },
  };
  const persisted = serializeTemplateDefinitionForPersistence(publishedDefinition);
  const now = new Date();

  await prisma.template.create({
    data: {
      name: "Demo Current/Savings Account Statement",
      labels: ["demo", "statement", "current-savings"],
      definition: persisted.definition,
      source: persisted.source,
      dataSource: persisted.dataSource,
      status: "PUBLISHED",
      version: 1,
      approvalRequestedAt: now,
      approvedAt: now,
      publishedAt: now,
      createdByUserId: adminUserId,
      updatedByUserId: adminUserId,
    },
  });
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
        metadata: toJsonValue(notificationSeed.metadata),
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
        metadata: toJsonValue(activityLogSeed.metadata),
        ipAddress: activityLogSeed.ipAddress ?? null,
        userAgent: activityLogSeed.userAgent ?? null,
      },
    });
  }
}

async function seedCustomersFromCsv(
  labelIdByName: Record<string, string>,
  userIdByEmail: Record<string, string>,
): Promise<Record<string, string>> {
  const adminSeed = seedData.users.find((user) => user.roles.includes("admin"));
  const adminEmail = adminSeed
    ? resolveSeedValue(adminSeed.email, adminSeed.emailEnv)
    : undefined;
  const adminUserId = adminEmail ? userIdByEmail[adminEmail] : undefined;

  const customerRows = loadCustomerCsv();
  const customerUidToId: Record<string, string> = {};

  for (const row of customerRows) {
    const customer = await prisma.customer.create({
      data: {
        uid: row.uid,
        firstName: row.firstName || null,
        lastName: row.lastName || null,
        fullName: row.fullName,
        mobile: row.mobile || null,
        whatsapp: row.whatsapp || null,
        email: row.email || null,
        whatsappOpted: row.whatsappOpted,
        mobileOpted: row.mobileOpted,
        emailOpted: row.emailOpted,
        deliveryOpted: row.deliveryOpted,
        source: row.source || null,
        metadata: row.metadata as Prisma.InputJsonValue,
        createdByUserId: adminUserId ?? null,
        updatedByUserId: adminUserId ?? null,
        labels: {
          create: row.labels
            .map((labelName) => {
              const labelId = labelIdByName[labelName];
              if (!labelId) {
                console.warn(`Skipping unknown label "${labelName}" for customer ${row.uid}`);
                return null;
              }
              return { labelId };
            })
            .filter((v): v is { labelId: string } => v !== null),
        },
      },
    });

    customerUidToId[row.uid] = customer.id;
  }

  console.info(`Seeded ${customerRows.length} customers from CSV`);
  return customerUidToId;
}

async function seedTransactionsFromCsv(
  customerUidToId: Record<string, string>,
): Promise<void> {
  const transactionRows = loadTransactionCsv();
  let skipped = 0;

  // Batch insert transactions for performance
  const createManyData: Prisma.TransactionCreateManyInput[] = [];

  for (const row of transactionRows) {
    // Verify the customer exists — skip if not found
    if (!customerUidToId[row.customerUid]) {
      skipped++;
      continue;
    }

    createManyData.push({
      customerUid: row.customerUid,
      transactionDate: new Date(row.transactionDate),
      description: row.description,
      referenceNumber: row.reference || null,
      metadata: {
        transactionId: row.transactionId,
        accountNumber: row.accountNumber,
        transactionType: row.transactionType,
        deposit: row.deposit,
        withdrawal: row.withdrawal,
        balance: row.balance,
        channel: row.channel,
      } as Prisma.InputJsonValue,
    });
  }

  // SQLite has a max host parameter limit; insert in batches of 500
  const BATCH_SIZE = 500;
  for (let i = 0; i < createManyData.length; i += BATCH_SIZE) {
    const batch = createManyData.slice(i, i + BATCH_SIZE);
    await prisma.transaction.createMany({ data: batch });
  }

  console.info(
    `Seeded ${createManyData.length} transactions from CSV` +
      (skipped > 0 ? ` (${skipped} skipped — customer not found)` : ""),
  );
}

async function main(): Promise<void> {
  await wipeDatabase();
  const permissionIdByName = await seedPermissions();
  const roleIdByName = await seedRoles(permissionIdByName);
  const userIdByEmail = await seedUsers(roleIdByName);
  const labelIdByName = await seedCustomerLabels();
  const customerFilterIdByName = await seedCustomerFilters(labelIdByName, userIdByEmail);
  const customerUidToId = await seedCustomersFromCsv(labelIdByName, userIdByEmail);
  await seedTransactionsFromCsv(customerUidToId);
  const transactionFilterIdByName = await seedDemoTransactionFilter(customerFilterIdByName, userIdByEmail);
  await seedDemoStatementTemplate({
    customerFilterIdByName,
    transactionFilterIdByName,
    userIdByEmail,
  });
  await seedDemoCommunicationTemplates(userIdByEmail);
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
