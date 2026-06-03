'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAccessPolicy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { buildCustomerFilterWhere, parseFilterDateValue } from '@/lib/customers/customer-filter-query';
import { compileWorkflowDefinition } from '@/lib/workflows/compiler';
import { normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';
import { normalizeSmsTemplateVariables } from '@/lib/sms-templates/variables';
import { workflowDraftGraphSchema } from '@/components/workflows/workflow.schema';
import type {
  WorkflowDefinitionStatusView,
  WorkflowDraftGraphV1,
  WorkflowTriggerTypeValue,
} from '@/components/workflows/workflow.types';
import { Prisma } from '@/lib/generated/prisma/client';
import type { CustomerFilterDefinition } from '@/components/customers/customer-filters';
import { summarizeCustomerFilterDefinition } from '@/components/customers/customer-filters';
import type { TransactionFilterDefinition, TransactionFilterDateCondition } from '@/components/transactions/transaction-filters';
import {
  summarizeTransactionFilterDefinition,
  transactionFilterDefinitionSchema,
  validateTransactionFilterDefinitionDates,
} from '@/components/transactions/transaction-filters';

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type WorkflowAudienceListItem = {
  id: string;
  name: string;
  description: string | null;
  customerFilterId: string;
  customerFilterName: string;
  customerFilterSummary: string;
  transactionFilterId: string | null;
  transactionFilterName: string | null;
  transactionFilterSummary: string | null;
  customerCount: number;
  createdAt: Date;
  updatedAt: Date;
  createdByName: string;
  updatedByName: string;
};

export type WorkflowDocumentDefinitionListItem = {
  id: string;
  name: string;
  description: string | null;
  statementTemplateId: string;
  statementTemplateName: string;
  statementTemplateVersion: number;
  outputFormat: 'PDF';
  storageFolderNodeId: string | null;
  storageFolderName: string | null;
  filenamePattern: string;
  linkTtlDays: number;
  createdAt: Date;
  updatedAt: Date;
  createdByName: string;
  updatedByName: string;
};

export type WorkflowTemplateOption = {
  id: string;
  name: string;
  channel: 'email' | 'sms';
  variableKeys: string[];
  templateVariables: Array<{
    key: string;
    label: string;
    type: 'string' | 'url';
  }>;
};

export type WorkflowStatementTemplateOption = {
  id: string;
  name: string;
  version: number;
  updatedAt: Date;
};

export type WorkflowStorageFolderOption = {
  id: string;
  name: string;
};

export type WorkflowListItem = {
  id: string;
  name: string;
  description: string | null;
  status: WorkflowDefinitionStatusView;
  triggerType: WorkflowTriggerTypeValue;
  version: number;
  updatedAt: Date;
  activatedAt: Date | null;
  updatedBy: string;
};

export type WorkflowEditorPayload = {
  id: string;
  name: string;
  description: string;
  status: WorkflowDefinitionStatusView;
  triggerType: WorkflowTriggerTypeValue;
  draftGraph: WorkflowDraftGraphV1;
  compiledDefinition: unknown;
  version: number;
  updatedAt: Date;
};

const workflowAudienceInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
  customerFilterId: z.string().cuid(),
  transactionFilterId: z.string().cuid().optional().nullable(),
});

const workflowAudienceUpdateSchema = workflowAudienceInputSchema.extend({
  audienceId: z.string().cuid(),
});

const workflowDocumentInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
  statementTemplateId: z.string().cuid(),
  outputFormat: z.literal('PDF').default('PDF'),
  storageFolderNodeId: z.string().cuid().optional().nullable(),
  filenamePattern: z.string().trim().min(1).max(120),
  linkTtlDays: z.coerce.number().int().min(1).max(365).default(30),
});

const workflowDocumentUpdateSchema = workflowDocumentInputSchema.extend({
  documentDefinitionId: z.string().cuid(),
});

const workflowIdSchema = z.object({
  workflowId: z.string().cuid(),
});

const createWorkflowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
});

const updateWorkflowDraftSchema = z.object({
  workflowId: z.string().cuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
  draftGraph: z.unknown(),
  baseVersion: z.number().int().positive(),
});

function mapWorkflowStatus(status: string): WorkflowDefinitionStatusView {
  switch (status) {
    case 'PENDING_APPROVAL':
      return 'pending_approval';
    case 'ACTIVE':
      return 'active';
    case 'ARCHIVED':
      return 'archived';
    default:
      return 'draft';
  }
}

function toTriggerTypeValue(value: string): WorkflowTriggerTypeValue {
  return value === 'SCHEDULE' ? 'SCHEDULE' : 'MANUAL';
}

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string } | null | undefined): string {
  if (!user) {
    return 'Unknown user';
  }

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return fullName || user.email;
}

function parseTransactionFilterDefinitionInput(input: unknown): { ok: true; value: TransactionFilterDefinition } | { ok: false; error: string } {
  let normalized = input;

  if (typeof input === 'string') {
    try {
      normalized = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Transaction filter definition must be valid JSON.' };
    }
  }

  const parsed = transactionFilterDefinitionSchema.safeParse(normalized);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid transaction filter definition.' };
  }

  const dateError = validateTransactionFilterDefinitionDates(parsed.data);
  if (dateError) {
    return { ok: false, error: dateError };
  }

  return { ok: true, value: parsed.data };
}

function buildTransactionDateWhere(condition: TransactionFilterDateCondition): Prisma.TransactionWhereInput | undefined {
  if (condition.operator === 'between') {
    const from = parseFilterDateValue(condition.value.from, 'start');
    const to = parseFilterDateValue(condition.value.to, 'end');

    if (!from || !to) {
      return undefined;
    }

    return {
      transactionDate: {
        gte: from,
        lte: to,
      },
    };
  }

  const parsed = parseFilterDateValue(condition.value, condition.operator === 'onOrAfter' ? 'start' : 'end');
  if (!parsed) {
    return undefined;
  }

  return {
    transactionDate: condition.operator === 'onOrAfter' ? { gte: parsed } : { lte: parsed },
  };
}

function mergeTransactionWhere(...clauses: Array<Prisma.TransactionWhereInput | undefined>): Prisma.TransactionWhereInput {
  const filtered = clauses.filter((clause): clause is Prisma.TransactionWhereInput => Boolean(clause));

  if (filtered.length === 0) {
    return {};
  }

  if (filtered.length === 1) {
    return filtered[0];
  }

  return { AND: filtered };
}

function buildTransactionFilterWhere(
  customerFilterDefinition: CustomerFilterDefinition,
  transactionFilterDefinition: TransactionFilterDefinition,
): Prisma.TransactionWhereInput | undefined {
  const customerWhere = buildCustomerFilterWhere(customerFilterDefinition);
  const transactionWhere = buildTransactionDateWhere(transactionFilterDefinition.transactionDate);
  const customerRelationWhere = customerWhere ? ({ customer: { is: customerWhere } } satisfies Prisma.TransactionWhereInput) : undefined;

  return mergeTransactionWhere(customerRelationWhere, transactionWhere);
}

function parseDraftGraph(input: unknown): WorkflowDraftGraphV1 {
  const parsed = workflowDraftGraphSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid workflow graph.');
  }

  return parsed.data;
}

function toJsonValue<T>(value: T): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function buildDefaultWorkflowDraftGraph(audienceId: string): WorkflowDraftGraphV1 {
  return {
    version: 1,
    nodes: [
      {
        id: 'trigger_manual',
        type: 'trigger.manual',
        config: {},
      },
      {
        id: 'audience',
        type: 'audience.load',
        config: {
          audienceId,
        },
      },
    ],
    edges: [
      {
        from: 'trigger_manual',
        to: 'audience',
      },
    ],
  };
}

async function countAudienceCustomers(input: {
  customerFilterDefinition: CustomerFilterDefinition;
  transactionFilterDefinition: TransactionFilterDefinition | null;
}): Promise<number> {
  if (!input.transactionFilterDefinition) {
    return prisma.customer.count({
      where: buildCustomerFilterWhere(input.customerFilterDefinition),
    });
  }

  const transactionWhere = buildTransactionFilterWhere(input.customerFilterDefinition, input.transactionFilterDefinition);
  const rows = await prisma.transaction.findMany({
    where: transactionWhere,
    select: {
      customerUid: true,
    },
    distinct: ['customerUid'],
  });

  return rows.length;
}

async function loadCompileResources(draftGraph: WorkflowDraftGraphV1) {
  const audienceIds = new Set<string>();
  const documentIds = new Set<string>();
  const emailTemplateIds = new Set<string>();
  const smsTemplateIds = new Set<string>();

  for (const node of draftGraph.nodes) {
    if (node.type === 'audience.load') {
      audienceIds.add(node.config.audienceId);
    }

    if (node.type === 'document.generate_statement') {
      documentIds.add(node.config.documentDefinitionId);
    }

    if (node.type === 'communication.send_email') {
      emailTemplateIds.add(node.config.emailTemplateId);
    }

    if (node.type === 'communication.send_sms') {
      smsTemplateIds.add(node.config.smsTemplateId);
    }
  }

  const [audiences, documents, emailTemplates, smsTemplates] = await Promise.all([
    prisma.workflowAudience.findMany({
      where: { id: { in: [...audienceIds] } },
      select: {
        id: true,
        name: true,
        customerFilterId: true,
        transactionFilterId: true,
        customerFilter: {
          select: {
            definition: true,
          },
        },
        transactionFilter: {
          select: {
            definition: true,
          },
        },
      },
    }),
    prisma.workflowDocumentDefinition.findMany({
      where: { id: { in: [...documentIds] } },
      select: {
        id: true,
        name: true,
        outputFormat: true,
        filenamePattern: true,
        linkTtlDays: true,
        storageFolderNodeId: true,
        statementTemplate: {
          select: {
            id: true,
            name: true,
            version: true,
            status: true,
            source: true,
          },
        },
      },
    }),
    prisma.emailTemplate.findMany({
      where: { id: { in: [...emailTemplateIds] } },
      select: {
        id: true,
        name: true,
        subject: true,
        mjml: true,
        variableKeys: true,
        templateVariables: true,
      },
    }),
    prisma.smsTemplate.findMany({
      where: { id: { in: [...smsTemplateIds] } },
      select: {
        id: true,
        name: true,
        body: true,
        variableKeys: true,
        templateVariables: true,
      },
    }),
  ]);

  return {
    audiences: new Map(audiences.map((audience) => [audience.id, {
      id: audience.id,
      name: audience.name,
      customerFilterId: audience.customerFilterId,
      customerFilterDefinition: audience.customerFilter.definition,
      transactionFilterId: audience.transactionFilterId,
      transactionFilterDefinition: audience.transactionFilter?.definition ?? null,
    }])),
    documents: new Map(documents.map((document) => [document.id, {
      id: document.id,
      name: document.name,
      outputFormat: document.outputFormat,
      filenamePattern: document.filenamePattern,
      linkTtlDays: document.linkTtlDays,
      storageFolderNodeId: document.storageFolderNodeId,
      statementTemplate: {
        id: document.statementTemplate.id,
        name: document.statementTemplate.name,
        version: document.statementTemplate.version,
        status: document.statementTemplate.status,
        source: document.statementTemplate.source,
      },
    }])),
    emailTemplates: new Map(emailTemplates.map((template) => [template.id, {
      id: template.id,
      channel: 'email' as const,
      name: template.name,
      variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((value): value is string => typeof value === 'string') : [],
      templateVariables: template.templateVariables,
      subject: template.subject,
      mjml: template.mjml,
    }])),
    smsTemplates: new Map(smsTemplates.map((template) => [template.id, {
      id: template.id,
      channel: 'sms' as const,
      name: template.name,
      variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((value): value is string => typeof value === 'string') : [],
      templateVariables: template.templateVariables,
      body: template.body,
    }])),
  };
}

export async function listWorkflowAudiences(): Promise<WorkflowAudienceListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const audiences = await prisma.workflowAudience.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      customerFilterId: true,
      transactionFilterId: true,
      customerFilter: {
        select: {
          name: true,
          definition: true,
        },
      },
      transactionFilter: {
        select: {
          name: true,
          definition: true,
        },
      },
      createdByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
      updatedByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  const items = await Promise.all(audiences.map(async (audience) => {
    const customerFilterDefinition = audience.customerFilter.definition as CustomerFilterDefinition;
    const transactionFilterDefinitionRaw = audience.transactionFilter?.definition;
    const parsedTransactionDefinition = transactionFilterDefinitionRaw
      ? parseTransactionFilterDefinitionInput(transactionFilterDefinitionRaw)
      : null;

    const transactionFilterDefinition = parsedTransactionDefinition?.ok ? parsedTransactionDefinition.value : null;

    return {
      id: audience.id,
      name: audience.name,
      description: audience.description,
      customerFilterId: audience.customerFilterId,
      customerFilterName: audience.customerFilter.name,
      customerFilterSummary: summarizeCustomerFilterDefinition(customerFilterDefinition),
      transactionFilterId: audience.transactionFilterId,
      transactionFilterName: audience.transactionFilter?.name ?? null,
      transactionFilterSummary: transactionFilterDefinition ? summarizeTransactionFilterDefinition(transactionFilterDefinition) : null,
      customerCount: await countAudienceCustomers({
        customerFilterDefinition,
        transactionFilterDefinition,
      }),
      createdAt: audience.createdAt,
      updatedAt: audience.updatedAt,
      createdByName: toDisplayUserName(audience.createdByUser),
      updatedByName: toDisplayUserName(audience.updatedByUser),
    } satisfies WorkflowAudienceListItem;
  }));

  return items;
}

export async function createWorkflowAudience(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = workflowAudienceInputSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow audience input.' };
  }

  const customerFilter = await prisma.customerFilter.findUnique({
    where: { id: parsed.data.customerFilterId },
    select: { id: true },
  });

  if (!customerFilter) {
    return { success: false, error: 'Selected customer filter was not found.' };
  }

  if (parsed.data.transactionFilterId) {
    const transactionFilter = await prisma.transactionFilter.findUnique({
      where: { id: parsed.data.transactionFilterId },
      select: { id: true },
    });

    if (!transactionFilter) {
      return { success: false, error: 'Selected transaction filter was not found.' };
    }
  }

  const audience = await prisma.workflowAudience.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      customerFilterId: parsed.data.customerFilterId,
      transactionFilterId: parsed.data.transactionFilterId || null,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/workflows/audiences');
  revalidatePath('/workflows');

  return { success: true, data: { id: audience.id } };
}

export async function updateWorkflowAudience(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = workflowAudienceUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow audience update.' };
  }

  const existing = await prisma.workflowAudience.findUnique({
    where: { id: parsed.data.audienceId },
    select: { id: true },
  });

  if (!existing) {
    return { success: false, error: 'Workflow audience not found.' };
  }

  await prisma.workflowAudience.update({
    where: { id: parsed.data.audienceId },
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      customerFilterId: parsed.data.customerFilterId,
      transactionFilterId: parsed.data.transactionFilterId || null,
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath('/workflows/audiences');
  revalidatePath('/workflows');

  return { success: true, data: { id: parsed.data.audienceId } };
}

export async function listWorkflowDocumentDefinitions(): Promise<WorkflowDocumentDefinitionListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const items = await prisma.workflowDocumentDefinition.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      outputFormat: true,
      storageFolderNodeId: true,
      filenamePattern: true,
      linkTtlDays: true,
      createdAt: true,
      updatedAt: true,
      statementTemplateId: true,
      statementTemplate: {
        select: {
          name: true,
          version: true,
        },
      },
      storageFolderNode: {
        select: {
          name: true,
        },
      },
      createdByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
      updatedByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  return items.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    statementTemplateId: item.statementTemplateId,
    statementTemplateName: item.statementTemplate.name,
    statementTemplateVersion: item.statementTemplate.version,
    outputFormat: item.outputFormat,
    storageFolderNodeId: item.storageFolderNodeId,
    storageFolderName: item.storageFolderNode?.name ?? null,
    filenamePattern: item.filenamePattern,
    linkTtlDays: item.linkTtlDays,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    createdByName: toDisplayUserName(item.createdByUser),
    updatedByName: toDisplayUserName(item.updatedByUser),
  }));
}

export async function createWorkflowDocumentDefinition(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = workflowDocumentInputSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow document input.' };
  }

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.statementTemplateId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!template || template.status !== 'PUBLISHED') {
    return { success: false, error: 'Workflow documents must use a published statement template.' };
  }

  const documentDefinition = await prisma.workflowDocumentDefinition.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      statementTemplateId: parsed.data.statementTemplateId,
      outputFormat: parsed.data.outputFormat,
      storageFolderNodeId: parsed.data.storageFolderNodeId || null,
      filenamePattern: parsed.data.filenamePattern,
      linkTtlDays: parsed.data.linkTtlDays,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/workflows/documents');
  revalidatePath('/workflows');

  return { success: true, data: { id: documentDefinition.id } };
}

export async function updateWorkflowDocumentDefinition(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = workflowDocumentUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow document update.' };
  }

  const existing = await prisma.workflowDocumentDefinition.findUnique({
    where: { id: parsed.data.documentDefinitionId },
    select: { id: true },
  });

  if (!existing) {
    return { success: false, error: 'Workflow document definition not found.' };
  }

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.statementTemplateId },
    select: {
      id: true,
      status: true,
    },
  });

  if (!template || template.status !== 'PUBLISHED') {
    return { success: false, error: 'Workflow documents must use a published statement template.' };
  }

  await prisma.workflowDocumentDefinition.update({
    where: { id: parsed.data.documentDefinitionId },
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      statementTemplateId: parsed.data.statementTemplateId,
      outputFormat: parsed.data.outputFormat,
      storageFolderNodeId: parsed.data.storageFolderNodeId || null,
      filenamePattern: parsed.data.filenamePattern,
      linkTtlDays: parsed.data.linkTtlDays,
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath('/workflows/documents');
  revalidatePath('/workflows');

  return { success: true, data: { id: parsed.data.documentDefinitionId } };
}

export async function listWorkflowStatementTemplateOptions(): Promise<WorkflowStatementTemplateOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  return prisma.template.findMany({
    where: {
      status: 'PUBLISHED',
    },
    select: {
      id: true,
      name: true,
      version: true,
      updatedAt: true,
    },
    orderBy: [{ updatedAt: 'desc' }],
  });
}

export async function listWorkflowStorageFolderOptions(): Promise<WorkflowStorageFolderOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const folders = await prisma.fileNode.findMany({
    where: {
      type: 'FOLDER',
      status: 'ACTIVE',
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: [{ name: 'asc' }],
    take: 100,
  });

  return folders;
}

export async function listWorkflowEmailTemplateOptions(): Promise<WorkflowTemplateOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const templates = await prisma.emailTemplate.findMany({
    select: {
      id: true,
      name: true,
      variableKeys: true,
      templateVariables: true,
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    channel: 'email',
    variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((entry): entry is string => typeof entry === 'string') : [],
    templateVariables: normalizeEmailTemplateTemplateVariables(template.templateVariables),
  }));
}

export async function listWorkflowSmsTemplateOptions(): Promise<WorkflowTemplateOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const templates = await prisma.smsTemplate.findMany({
    select: {
      id: true,
      name: true,
      variableKeys: true,
      templateVariables: true,
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    channel: 'sms',
    variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((entry): entry is string => typeof entry === 'string') : [],
    templateVariables: normalizeSmsTemplateVariables(template.templateVariables).map(({ key, label, type }) => ({ key, label, type })),
  }));
}

export async function listWorkflows(): Promise<WorkflowListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const workflows = await prisma.workflowDefinition.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      triggerType: true,
      version: true,
      updatedAt: true,
      activatedAt: true,
      updatedByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  return workflows.map((workflow) => ({
    id: workflow.id,
    name: workflow.name,
    description: workflow.description,
    status: mapWorkflowStatus(workflow.status),
    triggerType: toTriggerTypeValue(workflow.triggerType),
    version: workflow.version,
    updatedAt: workflow.updatedAt,
    activatedAt: workflow.activatedAt,
    updatedBy: toDisplayUserName(workflow.updatedByUser),
  }));
}

export async function getWorkflowForEditor(input: unknown): Promise<ActionResponse<WorkflowEditorPayload>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);
  const parsed = workflowIdSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  const workflow = await prisma.workflowDefinition.findUnique({
    where: { id: parsed.data.workflowId },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      triggerType: true,
      draftGraph: true,
      compiledDefinition: true,
      version: true,
      updatedAt: true,
    },
  });

  if (!workflow) {
    return { success: false, error: 'Workflow not found.' };
  }

  try {
    const draftGraph = parseDraftGraph(workflow.draftGraph);
    return {
      success: true,
      data: {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description ?? '',
        status: mapWorkflowStatus(workflow.status),
        triggerType: toTriggerTypeValue(workflow.triggerType),
        draftGraph,
        compiledDefinition: workflow.compiledDefinition,
        version: workflow.version,
        updatedAt: workflow.updatedAt,
      },
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow graph.' };
  }
}

export async function createWorkflow(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = createWorkflowSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow input.' };
  }

  const defaultAudience = await prisma.workflowAudience.findFirst({
    orderBy: [{ updatedAt: 'desc' }],
    select: {
      id: true,
    },
  });

  if (!defaultAudience) {
    return { success: false, error: 'Create at least one workflow audience before creating a workflow.' };
  }

  const workflow = await prisma.workflowDefinition.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      status: 'DRAFT',
      triggerType: 'MANUAL',
      triggerConfig: {
        type: 'manual',
      },
      draftGraph: toJsonValue(buildDefaultWorkflowDraftGraph(defaultAudience.id)),
      compiledDefinition: Prisma.DbNull,
      version: 1,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/workflows');

  return { success: true, data: { id: workflow.id } };
}

export async function updateWorkflowDraft(input: unknown): Promise<ActionResponse<{ id: string; version: number; status: WorkflowDefinitionStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = updateWorkflowDraftSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow update input.' };
  }

  const existing = await prisma.workflowDefinition.findUnique({
    where: { id: parsed.data.workflowId },
    select: {
      id: true,
      version: true,
      status: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (parsed.data.baseVersion !== existing.version) {
    return { success: false, error: 'Workflow version changed on the server. Reload and try again.' };
  }

  let draftGraph: WorkflowDraftGraphV1;
  try {
    draftGraph = parseDraftGraph(parsed.data.draftGraph);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow graph.' };
  }

  const compilePreviewResources = await loadCompileResources(draftGraph);

  try {
    compileWorkflowDefinition({
      draftGraph: toJsonValue(draftGraph),
      resources: compilePreviewResources,
    });
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to validate workflow graph.',
    };
  }

  const triggerNode = draftGraph.nodes.find((node) => node.type === 'trigger.manual' || node.type === 'trigger.schedule');
  const triggerType = triggerNode?.type === 'trigger.schedule' ? 'SCHEDULE' : 'MANUAL';
  const triggerConfig = triggerNode?.type === 'trigger.schedule'
    ? { type: 'schedule', schedule: triggerNode.config }
    : { type: 'manual' };

  const updated = await prisma.workflowDefinition.update({
    where: { id: parsed.data.workflowId },
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      draftGraph,
      triggerType,
      triggerConfig: toJsonValue(triggerConfig),
      status: 'DRAFT',
      compiledDefinition: Prisma.DbNull,
      submittedAt: null,
      approvedAt: null,
      activatedAt: null,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
      version: true,
      status: true,
    },
  });

  revalidatePath('/workflows');
  revalidatePath(`/workflows/${updated.id}/edit`);

  return {
    success: true,
    data: {
      id: updated.id,
      version: updated.version,
      status: mapWorkflowStatus(updated.status),
    },
  };
}

export async function submitWorkflowForApproval(input: unknown): Promise<ActionResponse<{ status: WorkflowDefinitionStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = workflowIdSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  const existing = await prisma.workflowDefinition.findUnique({
    where: { id: parsed.data.workflowId },
    select: {
      id: true,
      status: true,
      draftGraph: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (existing.status !== 'DRAFT') {
    return { success: false, error: 'Only draft workflows can be submitted for approval.' };
  }

  let draftGraph: WorkflowDraftGraphV1;
  try {
    draftGraph = parseDraftGraph(existing.draftGraph);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow graph.' };
  }

  const resources = await loadCompileResources(draftGraph);

  try {
    compileWorkflowDefinition({
      draftGraph,
      resources,
    });
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Workflow validation failed.' };
  }

  await prisma.workflowDefinition.update({
    where: { id: parsed.data.workflowId },
    data: {
      status: 'PENDING_APPROVAL',
      submittedAt: new Date(),
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath('/workflows');
  revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

  return { success: true, data: { status: 'pending_approval' } };
}

export async function approveAndActivateWorkflow(input: unknown): Promise<ActionResponse<{ status: WorkflowDefinitionStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsApprove);
  const parsed = workflowIdSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  const existing = await prisma.workflowDefinition.findUnique({
    where: { id: parsed.data.workflowId },
    select: {
      id: true,
      status: true,
      draftGraph: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (existing.status !== 'PENDING_APPROVAL') {
    return { success: false, error: 'Only workflows pending approval can be activated.' };
  }

  let draftGraph: WorkflowDraftGraphV1;
  try {
    draftGraph = parseDraftGraph(existing.draftGraph);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow graph.' };
  }

  const resources = await loadCompileResources(draftGraph);

  try {
    const compileResult = compileWorkflowDefinition({
      draftGraph,
      resources,
    });

    await prisma.workflowDefinition.update({
      where: { id: parsed.data.workflowId },
      data: {
        status: 'ACTIVE',
        triggerType: compileResult.triggerType,
        triggerConfig: toJsonValue(compileResult.triggerConfig),
        compiledDefinition: toJsonValue(compileResult.compiledDefinition),
        approvedAt: new Date(),
        activatedAt: new Date(),
        updatedByUserId: session.user.id,
      },
    });
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Workflow compilation failed.' };
  }

  revalidatePath('/workflows');
  revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

  return { success: true, data: { status: 'active' } };
}
