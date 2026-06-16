'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAccessPolicy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
  buildDefaultWorkflowDraftDefinition,
  buildDefaultWorkflowDraftGraph,
  compileWorkflowDefinition,
  parseWorkflowDraftDefinition,
  parseWorkflowDraftGraph,
  workflowGraphToDefinition,
  type WorkflowCompilerResources,
} from '@/lib/workflows/compiler';
import { normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';
import { normalizeSmsTemplateVariables } from '@/lib/sms-templates/variables';
import { Prisma } from '@/lib/generated/prisma/client';
import {
  buildCustomerFilterWhere,
  collectCustomerFilterLabelIds,
  parseCustomerFilterDefinitionInput,
  parseFilterDateValue,
} from '@/lib/customers/customer-filter-query';
import {
  summarizeCustomerFilterDefinition,
  type CustomerFilterDefinition,
} from '@/components/customers/customer-filters';
import {
  summarizeTransactionFilterDefinition,
  transactionFilterDefinitionSchema,
  type TransactionFilterDateCondition,
  type TransactionFilterDefinition,
} from '@/components/transactions/transaction-filters';
import type {
  WorkflowDefinitionStatusView,
  WorkflowDraftDefinitionV1,
  WorkflowDraftGraphV1,
  WorkflowTriggerTypeValue,
} from '@/components/workflows/workflow.types';

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type WorkflowFilterOption = {
  id: string;
  name: string;
  summary: string;
  customerCount: number;
};

export type WorkflowTransactionFilterOption = {
  id: string;
  name: string;
  customerFilterName: string;
  customerFilterSummary: string;
  summary: string;
  customerCount: number;
  transactionCount: number;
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
  editorHref: string;
};

export type WorkflowStatementTemplateOption = {
  id: string;
  name: string;
  version: number;
  updatedAt: Date;
  editorHref: string;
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
  draftDefinition: WorkflowDraftDefinitionV1;
  compiledDefinition: unknown;
  version: number;
  updatedAt: Date;
};

const workflowIdSchema = z.object({
  workflowId: z.string().cuid(),
});

const createWorkflowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
});

const updateWorkflowDraftSchema = z.object({
  workflowId: z.string().cuid(),
  draftDefinition: z.unknown(),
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
  let normalizedInput = input;

  if (typeof input === 'string') {
    try {
      normalizedInput = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Transaction filter definition must be valid JSON.' };
    }
  }

  const parsed = transactionFilterDefinitionSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid transaction filter definition.' };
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
    } satisfies Prisma.TransactionWhereInput;
  }

  const parsed = parseFilterDateValue(condition.value, condition.operator === 'onOrAfter' ? 'start' : 'end');
  if (!parsed) {
    return undefined;
  }

  return {
    transactionDate: condition.operator === 'onOrAfter' ? { gte: parsed } : { lte: parsed },
  } satisfies Prisma.TransactionWhereInput;
}

function mergeTransactionWhere(
  ...clauses: Array<Prisma.TransactionWhereInput | undefined>
): Prisma.TransactionWhereInput {
  const filteredClauses = clauses.filter((clause): clause is Prisma.TransactionWhereInput => Boolean(clause));

  if (filteredClauses.length === 0) {
    return {};
  }

  if (filteredClauses.length === 1) {
    return filteredClauses[0];
  }

  return { AND: filteredClauses };
}

function buildWorkflowTransactionFilterWhere(
  customerFilterDefinition: CustomerFilterDefinition,
  transactionFilterDefinition: TransactionFilterDefinition,
): Prisma.TransactionWhereInput {
  const customerWhere = buildCustomerFilterWhere(customerFilterDefinition);
  const transactionDateWhere = buildTransactionDateWhere(transactionFilterDefinition.transactionDate);
  const customerRelationWhere = customerWhere
    ? ({ customer: { is: customerWhere } } satisfies Prisma.TransactionWhereInput)
    : undefined;

  return mergeTransactionWhere(customerRelationWhere, transactionDateWhere);
}

async function loadLabelNameById(definitions: CustomerFilterDefinition[]): Promise<Map<string, string>> {
  const labelIds = [...new Set(definitions.flatMap((definition) => collectCustomerFilterLabelIds(definition.root)))];

  if (labelIds.length === 0) {
    return new Map();
  }

  const labels = await prisma.label.findMany({
    where: {
      id: {
        in: labelIds,
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  return new Map(labels.map((label) => [label.id, label.name]));
}

function toJsonValue<T>(value: T): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

async function loadCompileResources(draftDefinition: WorkflowDraftDefinitionV1): Promise<WorkflowCompilerResources> {
  const customerFilterIds = draftDefinition.targeting.customerFilterId ? [draftDefinition.targeting.customerFilterId] : [];
  const transactionFilterIds = draftDefinition.targeting.transactionFilterId ? [draftDefinition.targeting.transactionFilterId] : [];
  const statementTemplateIds = draftDefinition.statement?.templateId ? [draftDefinition.statement.templateId] : [];
  const emailTemplateIds = draftDefinition.messages.filter((message) => message.type === 'email' && message.templateId).map((message) => message.templateId);
  const smsTemplateIds = draftDefinition.messages.filter((message) => message.type === 'sms' && message.templateId).map((message) => message.templateId);

  const [customerFilters, transactionFilters, statementTemplates, emailTemplates, smsTemplates] = await Promise.all([
    prisma.customerFilter.findMany({
      where: { id: { in: customerFilterIds } },
      select: { id: true, name: true, definition: true },
    }),
    prisma.transactionFilter.findMany({
      where: { id: { in: transactionFilterIds } },
      select: { id: true, name: true, definition: true },
    }),
    prisma.template.findMany({
      where: { id: { in: statementTemplateIds } },
      select: { id: true, name: true, version: true, status: true, source: true },
    }),
    prisma.emailTemplate.findMany({
      where: { id: { in: emailTemplateIds } },
      select: { id: true, name: true, subject: true, mjml: true, variableKeys: true, templateVariables: true },
    }),
    prisma.smsTemplate.findMany({
      where: { id: { in: smsTemplateIds } },
      select: { id: true, name: true, body: true, variableKeys: true, templateVariables: true },
    }),
  ]);

  return {
    customerFilters: new Map(customerFilters.map((entry) => [entry.id, entry])),
    transactionFilters: new Map(transactionFilters.map((entry) => [entry.id, entry])),
    statementTemplates: new Map(statementTemplates.map((entry) => [entry.id, entry])),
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

function resolveStoredDraftDefinition(workflow: {
  name: string;
  description: string | null;
  draftDefinition: unknown;
  draftGraph: unknown;
}): WorkflowDraftDefinitionV1 {
  if (workflow.draftDefinition) {
    try {
      return parseWorkflowDraftDefinition(workflow.draftDefinition);
    } catch {
      // Fall through to legacy graph backfill.
    }
  }

  const draftGraph = parseWorkflowDraftGraph(workflow.draftGraph);
  return workflowGraphToDefinition(draftGraph, {
    name: workflow.name,
    description: workflow.description,
  });
}

export async function listWorkflowCustomerFilterOptions(): Promise<WorkflowFilterOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const filters = await prisma.customerFilter.findMany({
    select: {
      id: true,
      name: true,
      definition: true,
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  const parsedDefinitions = filters.map((filter) => ({
    id: filter.id,
    name: filter.name,
    parsed: parseCustomerFilterDefinitionInput(filter.definition),
  }));
  const validDefinitions = parsedDefinitions
    .filter((entry): entry is typeof entry & { parsed: { ok: true; value: CustomerFilterDefinition } } => entry.parsed.ok)
    .map((entry) => entry.parsed.value);
  const labelNameById = await loadLabelNameById(validDefinitions);

  return Promise.all(parsedDefinitions.map(async (filter) => {
    if (!filter.parsed.ok) {
      return {
        id: filter.id,
        name: filter.name,
        summary: filter.parsed.error,
        customerCount: 0,
      };
    }

    const where = buildCustomerFilterWhere(filter.parsed.value);
    const customerCount = await prisma.customer.count({ where });

    return {
      id: filter.id,
      name: filter.name,
      summary: summarizeCustomerFilterDefinition(filter.parsed.value, (labelId) => labelNameById.get(labelId) ?? null),
      customerCount,
    };
  }));
}

export async function listWorkflowTransactionFilterOptions(): Promise<WorkflowTransactionFilterOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const filters = await prisma.transactionFilter.findMany({
    select: {
      id: true,
      name: true,
      definition: true,
      customerFilter: {
        select: {
          id: true,
          name: true,
          definition: true,
        },
      },
    },
    orderBy: [{ updatedAt: 'desc' }],
  });

  const customerDefinitions = filters
    .map((filter) => parseCustomerFilterDefinitionInput(filter.customerFilter.definition))
    .filter((entry): entry is { ok: true; value: CustomerFilterDefinition } => entry.ok)
    .map((entry) => entry.value);
  const labelNameById = await loadLabelNameById(customerDefinitions);

  return Promise.all(filters.map(async (filter) => {
    const customerDefinition = parseCustomerFilterDefinitionInput(filter.customerFilter.definition);
    const transactionDefinition = parseTransactionFilterDefinitionInput(filter.definition);

    if (!customerDefinition.ok || !transactionDefinition.ok) {
      return {
        id: filter.id,
        name: filter.name,
        customerFilterName: filter.customerFilter.name,
        customerFilterSummary: customerDefinition.ok ? summarizeCustomerFilterDefinition(customerDefinition.value) : customerDefinition.error,
        summary: transactionDefinition.ok ? summarizeTransactionFilterDefinition(transactionDefinition.value) : transactionDefinition.error,
        customerCount: 0,
        transactionCount: 0,
      };
    }

    const customerWhere = buildCustomerFilterWhere(customerDefinition.value);
    const transactionWhere = buildWorkflowTransactionFilterWhere(customerDefinition.value, transactionDefinition.value);
    const [customerCount, transactionCount] = await Promise.all([
      prisma.customer.count({ where: customerWhere }),
      prisma.transaction.count({ where: transactionWhere }),
    ]);

    return {
      id: filter.id,
      name: filter.name,
      customerFilterName: filter.customerFilter.name,
      customerFilterSummary: summarizeCustomerFilterDefinition(customerDefinition.value, (labelId) => labelNameById.get(labelId) ?? null),
      summary: summarizeTransactionFilterDefinition(transactionDefinition.value),
      customerCount,
      transactionCount,
    };
  }));
}

export async function listWorkflowStatementTemplateOptions(): Promise<WorkflowStatementTemplateOption[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const templates = await prisma.template.findMany({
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

  return templates.map((template) => ({
    ...template,
    editorHref: `/statement-template/${template.id}/edit`,
  }));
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
    editorHref: `/email-templates/${template.id}/edit`,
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
    editorHref: `/sms-templates/${template.id}/edit`,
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
      draftDefinition: true,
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
    const draftDefinition = resolveStoredDraftDefinition(workflow);
    return {
      success: true,
      data: {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description ?? '',
        status: mapWorkflowStatus(workflow.status),
        triggerType: toTriggerTypeValue(workflow.triggerType),
        draftDefinition,
        compiledDefinition: workflow.compiledDefinition,
        version: workflow.version,
        updatedAt: workflow.updatedAt,
      },
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow definition.' };
  }
}

export async function createWorkflow(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);
  const parsed = createWorkflowSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow input.' };
  }

  const draftDefinition = buildDefaultWorkflowDraftDefinition({
    name: parsed.data.name,
    description: parsed.data.description,
  });

  const workflow = await prisma.workflowDefinition.create({
    data: {
      name: draftDefinition.name,
      description: draftDefinition.description || null,
      status: 'DRAFT',
      triggerType: 'MANUAL',
      triggerConfig: {
        type: 'manual',
      },
      draftDefinition: toJsonValue(draftDefinition),
      draftGraph: toJsonValue(buildDefaultWorkflowDraftGraph()),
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

export async function updateWorkflowDraft(input: unknown): Promise<ActionResponse<{
  id: string;
  version: number;
  status: WorkflowDefinitionStatusView;
  validationError: string | null;
}>> {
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
      draftGraph: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (parsed.data.baseVersion !== existing.version) {
    return { success: false, error: 'Workflow version changed on the server. Reload and try again.' };
  }

  let draftDefinition: WorkflowDraftDefinitionV1;
  try {
    draftDefinition = parseWorkflowDraftDefinition(parsed.data.draftDefinition);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow definition.' };
  }

  let compiledDraftGraph: WorkflowDraftGraphV1 | null = null;
  let validationError: string | null = null;

  try {
    const resources = await loadCompileResources(draftDefinition);
    const compileResult = await compileWorkflowDefinition({
      draftDefinition,
      resources,
    });
    compiledDraftGraph = compileResult.draftGraph;
  } catch (error) {
    validationError = error instanceof Error ? error.message : 'Workflow validation failed.';
  }

  const updated = await prisma.workflowDefinition.update({
    where: { id: parsed.data.workflowId },
    data: {
      name: draftDefinition.name,
      description: draftDefinition.description || null,
      draftDefinition: toJsonValue(draftDefinition),
      draftGraph: toJsonValue(compiledDraftGraph ?? existing.draftGraph),
      triggerType: draftDefinition.trigger.type === 'schedule' ? 'SCHEDULE' : 'MANUAL',
      triggerConfig: toJsonValue(draftDefinition.trigger),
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
      validationError,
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
      name: true,
      description: true,
      draftDefinition: true,
      draftGraph: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (existing.status !== 'DRAFT') {
    return { success: false, error: 'Only draft workflows can be submitted for approval.' };
  }

  let draftDefinition: WorkflowDraftDefinitionV1;
  try {
    draftDefinition = resolveStoredDraftDefinition(existing);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow definition.' };
  }

  const resources = await loadCompileResources(draftDefinition);

  try {
    compileWorkflowDefinition({
      draftDefinition,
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
      name: true,
      description: true,
      draftDefinition: true,
      draftGraph: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (existing.status !== 'PENDING_APPROVAL') {
    return { success: false, error: 'Only workflows pending approval can be activated.' };
  }

  let draftDefinition: WorkflowDraftDefinitionV1;
  try {
    draftDefinition = resolveStoredDraftDefinition(existing);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Invalid workflow definition.' };
  }

  const resources = await loadCompileResources(draftDefinition);

  try {
    const compileResult = compileWorkflowDefinition({
      draftDefinition,
      resources,
    });

    await prisma.workflowDefinition.update({
      where: { id: parsed.data.workflowId },
      data: {
        status: 'ACTIVE',
        draftDefinition: toJsonValue(compileResult.draftDefinition),
        draftGraph: toJsonValue(compileResult.draftGraph),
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
