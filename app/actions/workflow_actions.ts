'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  aggregateWorkflowReportRows,
  type WorkflowReportData,
  type WorkflowReportFilters,
  type WorkflowReportLogRow,
  workflowReportFiltersSchema,
} from '@/lib/workflows/dummy-delivery';
import { requireAccessPolicy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { extractEmailTemplateVariableKeys, normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';
import { extractSmsTemplateVariableKeys, normalizeSmsTemplateVariables } from '@/lib/sms-templates/variables';
import { listWhatsAppTemplates } from '@/lib/whatsapp-templates/library';
import { executeWorkflowRun, type WorkflowExecutionSummary } from '@/lib/workflows/runtime';
import { migrateLegacyTemplateToDefinition } from '@/components/template/editor/statement-template-definition';
import {
  createDefaultWorkflowDefinition,
  createDefaultWorkflowEditorState,
  getWorkflowBlockingIssues,
  migrateWorkflowDefinition,
  migrateWorkflowEditorState,
  parseWorkflowDefinition,
  parseWorkflowEditorState,
  planWorkflowExecution,
  type WorkflowDefinition,
  type WorkflowEditorState,
  type WorkflowTemplateCatalog,
} from '@/components/workflows/editor/workflow-definition';

const createWorkflowSchema = z.object({
  name: z.string().trim().min(1, 'Workflow name is required.').max(120, 'Workflow name is too long.'),
  description: z.string().trim().max(500, 'Workflow description is too long.').optional().or(z.literal('')),
});

const workflowIdSchema = z.object({
  workflowId: z.string().cuid(),
});

const runWorkflowSchema = workflowIdSchema;

const setWorkflowStatusSchema = z.object({
  workflowId: z.string().cuid(),
  status: z.enum(['active', 'inactive', 'archive']),
});

const updateWorkflowSchema = z.object({
  workflowId: z.string().cuid(),
  name: z.string().trim().min(1, 'Workflow name is required.').max(120, 'Workflow name is too long.'),
  description: z.string().trim().max(500, 'Workflow description is too long.').optional().or(z.literal('')),
  definition: z.custom<WorkflowDefinition>((value) => parseWorkflowDefinition(value).success, {
    message: 'Invalid workflow definition payload.',
  }),
  editorState: z.custom<WorkflowEditorState>((value) => parseWorkflowEditorState(value).success, {
    message: 'Invalid workflow editor state payload.',
  }),
  baseVersion: z.number().int().positive(),
});

export type WorkflowStatusView = 'active' | 'inactive' | 'archive';
export type WorkflowStageView = 'idle' | 'in_progress' | 'error';

export type WorkflowListItem = {
  id: string;
  name: string;
  description: string | null;
  status: WorkflowStatusView;
  stage: WorkflowStageView;
  version: number;
  updatedAt: Date;
  updatedBy: string;
};

export type WorkflowEditorCatalogs = WorkflowTemplateCatalog;

export type WorkflowEditorPayload = {
  id: string;
  name: string;
  description: string | null;
  status: WorkflowStatusView;
  stage: WorkflowStageView;
  version: number;
  definition: WorkflowDefinition;
  editorState: WorkflowEditorState;
  updatedAt: Date;
};

export type WorkflowRunHistoryItem = {
  id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  mode: 'dry' | 'live';
  triggerType: string;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  steps: Array<{
    id: string;
    nodeId: string;
    nodeType: string;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
    startedAt: Date | null;
    completedAt: Date | null;
  }>;
};

export type WorkflowReportsPayload = WorkflowReportData;

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

function mapWorkflowStatus(status: string): WorkflowStatusView {
  switch (status) {
    case 'INACTIVE':
      return 'inactive';
    case 'ARCHIVE':
      return 'archive';
    default:
      return 'active';
  }
}

function mapWorkflowStage(stage: string): WorkflowStageView {
  switch (stage) {
    case 'IN_PROGRESS':
      return 'in_progress';
    case 'ERROR':
      return 'error';
    default:
      return 'idle';
  }
}

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string }): string {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return fullName.length > 0 ? fullName : user.email;
}

function mapRunStatus(status: string): WorkflowRunHistoryItem['status'] {
  switch (status) {
    case 'RUNNING':
      return 'running';
    case 'COMPLETED':
      return 'completed';
    case 'FAILED':
      return 'failed';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'pending';
  }
}

function mapStepStatus(status: string): WorkflowRunHistoryItem['steps'][number]['status'] {
  switch (status) {
    case 'RUNNING':
      return 'running';
    case 'COMPLETED':
      return 'completed';
    case 'FAILED':
      return 'failed';
    case 'SKIPPED':
      return 'skipped';
    default:
      return 'pending';
  }
}

function mapDeliveryStatus(status: string): WorkflowReportLogRow['status'] {
  if (status === 'ACCEPTED') {
    return 'accepted';
  }

  if (status === 'SKIPPED') {
    return 'skipped';
  }

  return 'failed';
}

function buildCreatedAtRange(filters: WorkflowReportFilters) {
  const range: { gte?: Date; lte?: Date } = {};

  if (filters.dateFrom) {
    range.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
  }

  if (filters.dateTo) {
    range.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
  }

  return Object.keys(range).length > 0 ? range : undefined;
}

function buildLogWhere(filters: WorkflowReportFilters, channel: 'email' | 'sms') {
  const createdAt = buildCreatedAtRange(filters);
  const status = filters.status === 'all'
    ? undefined
    : filters.status.toUpperCase() as 'ACCEPTED' | 'SKIPPED' | 'FAILED';
  const isTestRun = filters.isTestRun === 'all'
    ? undefined
    : filters.isTestRun === 'true';

  return {
    workflowId: filters.workflowId,
    status,
    isTestRun,
    ...(createdAt ? { createdAt } : {}),
    ...(filters.channel !== 'all' && filters.channel !== channel ? { id: '__never__' } : {}),
  };
}

function toSortedUnique(values: Iterable<string>) {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function buildStatementTemplateOutputContract(template: {
  definition: unknown;
  source: string | null;
  dataSource: unknown;
}) {
  const definition = migrateLegacyTemplateToDefinition({
    definition: template.definition,
    source: template.source ?? '',
    dataSource: typeof template.dataSource === 'string' ? template.dataSource : JSON.stringify(template.dataSource ?? {}),
  });

  const customerFields = toSortedUnique([
    'uid',
    'firstName',
    'lastName',
    'fullName',
    ...definition.dataContract.customerFields.required,
    ...definition.dataContract.customerFields.optional,
  ]);
  const variableKeys = toSortedUnique([
    ...customerFields.map((field) => `customer.${field}`),
    'template.statement_link',
    'template.statement_period_from',
    'template.statement_period_to',
  ]);
  const recipientCapabilities = [
    customerFields.includes('email') ? 'email' : null,
    customerFields.includes('mobile') ? 'mobile' : null,
    customerFields.includes('whatsapp') ? 'whatsapp' : null,
  ].filter(Boolean) as Array<'email' | 'mobile' | 'whatsapp'>;

  return {
    requiresStatementPeriod: definition.dataContract.statementPeriod.required,
    outputContract: {
      producedOutputTypes: ['statement.rendered'] as const,
      variableKeys,
      recipientCapabilities,
    },
  };
}

function buildEmailTemplateRequirement(input: {
  id: string;
  name: string;
  subject: string;
  mjml: string;
  templateVariables: unknown;
}) {
  return {
    id: input.id,
    name: input.name,
    requiredVariableKeys: extractEmailTemplateVariableKeys(input.subject, input.mjml)
      .filter((key) => {
        if (key.startsWith('customer.')) {
          return true;
        }

        if (!key.startsWith('template.')) {
          return false;
        }

        const templateVariables = normalizeEmailTemplateTemplateVariables(input.templateVariables);
        return templateVariables.some((variable) => `template.${variable.key}` === key);
      }),
    recipientRequirement: 'email' as const,
  };
}

function buildSmsTemplateRequirement(input: {
  id: string;
  name: string;
  body: string;
  templateVariables: unknown;
}) {
  return {
    id: input.id,
    name: input.name,
    requiredVariableKeys: extractSmsTemplateVariableKeys(input.body)
      .filter((key) => {
        if (key.startsWith('customer.')) {
          return true;
        }

        if (!key.startsWith('template.')) {
          return false;
        }

        const templateVariables = normalizeSmsTemplateVariables(input.templateVariables);
        return templateVariables.some((variable) => `template.${variable.key}` === key);
      }),
    recipientRequirement: 'mobile' as const,
  };
}

export async function getWorkflowEditorCatalogs(): Promise<WorkflowEditorCatalogs> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const [statementTemplates, emailTemplates, smsTemplates] = await Promise.all([
    prisma.template.findMany({
      select: {
        id: true,
        name: true,
        status: true,
        definition: true,
        source: true,
        dataSource: true,
      },
      orderBy: [{ name: 'asc' }],
    }),
    prisma.emailTemplate.findMany({
      select: {
        id: true,
        name: true,
        subject: true,
        mjml: true,
        templateVariables: true,
      },
      orderBy: [{ name: 'asc' }],
    }),
    prisma.smsTemplate.findMany({
      select: {
        id: true,
        name: true,
        body: true,
        templateVariables: true,
      },
      orderBy: [{ name: 'asc' }],
    }),
  ]);

  return {
    statementTemplates: statementTemplates.map((template) => {
      const output = buildStatementTemplateOutputContract(template);

      return {
        id: template.id,
        name: template.name,
        status: template.status === 'PUBLISHED'
          ? 'published'
          : template.status === 'PENDING_APPROVAL'
            ? 'pending_approval'
            : template.status === 'ARCHIVED'
              ? 'archived'
              : 'draft',
        requiresStatementPeriod: output.requiresStatementPeriod,
        outputContract: output.outputContract,
      };
    }),
    emailTemplates: emailTemplates.map(buildEmailTemplateRequirement),
    smsTemplates: smsTemplates.map(buildSmsTemplateRequirement),
    whatsappTemplates: listWhatsAppTemplates().map((template) => ({
      id: template.id,
      name: template.name,
      requiredVariableKeys: [],
      recipientRequirement: 'whatsapp',
    })),
  };
}

export async function listWorkflowRuns(input: unknown): Promise<ActionResponse<WorkflowRunHistoryItem[]>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const parsed = workflowIdSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  const runs = await prisma.workflowRun.findMany({
    where: { workflowId: parsed.data.workflowId },
    select: {
      id: true,
      status: true,
      mode: true,
      triggerType: true,
      startedAt: true,
      completedAt: true,
      createdAt: true,
      steps: {
        select: {
          id: true,
          nodeId: true,
          nodeType: true,
          status: true,
          startedAt: true,
          completedAt: true,
        },
        orderBy: [{ createdAt: 'asc' }],
      },
    },
    orderBy: [{ createdAt: 'desc' }],
    take: 10,
  });

  return {
    success: true,
    data: runs.map((run) => ({
      id: run.id,
      status: mapRunStatus(run.status),
      mode: run.mode === 'LIVE' ? 'live' : 'dry',
      triggerType: run.triggerType,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      createdAt: run.createdAt,
      steps: run.steps.map((step) => ({
        id: step.id,
        nodeId: step.nodeId,
        nodeType: step.nodeType,
        status: mapStepStatus(step.status),
        startedAt: step.startedAt,
        completedAt: step.completedAt,
      })),
    })),
  };
}

export async function listWorkflows(): Promise<WorkflowListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const workflows = await prisma.workflow.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      stage: true,
      version: true,
      updatedAt: true,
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
    stage: mapWorkflowStage(workflow.stage),
    version: workflow.version,
    updatedAt: workflow.updatedAt,
    updatedBy: toDisplayUserName(workflow.updatedByUser),
  }));
}

export async function getWorkflowReportData(input: unknown): Promise<ActionResponse<WorkflowReportsPayload>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const parsed = workflowReportFiltersSchema.safeParse(input ?? {});
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow report filters.' };
  }

  const filters = parsed.data;
  const [emailLogs, smsLogs] = await Promise.all([
    prisma.emailLog.findMany({
      where: buildLogWhere(filters, 'email'),
      select: {
        id: true,
        workflowId: true,
        workflowRunId: true,
        workflowRunStepId: true,
        communicationRunId: true,
        templateId: true,
        customerId: true,
        customerUid: true,
        recipient: true,
        status: true,
        isTestRun: true,
        providerMode: true,
        createdAt: true,
        workflow: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    }),
    prisma.smsLog.findMany({
      where: buildLogWhere(filters, 'sms'),
      select: {
        id: true,
        workflowId: true,
        workflowRunId: true,
        workflowRunStepId: true,
        communicationRunId: true,
        templateId: true,
        customerId: true,
        customerUid: true,
        recipient: true,
        status: true,
        isTestRun: true,
        providerMode: true,
        createdAt: true,
        workflow: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    }),
  ]);

  const rows: WorkflowReportLogRow[] = [
    ...emailLogs.map((log) => ({
      id: log.id,
      channel: 'email' as const,
      workflowId: log.workflowId,
      workflowName: log.workflow.name,
      workflowRunId: log.workflowRunId,
      workflowRunStepId: log.workflowRunStepId,
      communicationRunId: log.communicationRunId,
      templateId: log.templateId,
      customerId: log.customerId,
      customerUid: log.customerUid,
      recipient: log.recipient,
      status: mapDeliveryStatus(log.status),
      isTestRun: log.isTestRun,
      providerMode: log.providerMode,
      createdAt: log.createdAt,
    })),
    ...smsLogs.map((log) => ({
      id: log.id,
      channel: 'sms' as const,
      workflowId: log.workflowId,
      workflowName: log.workflow.name,
      workflowRunId: log.workflowRunId,
      workflowRunStepId: log.workflowRunStepId,
      communicationRunId: log.communicationRunId,
      templateId: log.templateId,
      customerId: log.customerId,
      customerUid: log.customerUid,
      recipient: log.recipient,
      status: mapDeliveryStatus(log.status),
      isTestRun: log.isTestRun,
      providerMode: log.providerMode,
      createdAt: log.createdAt,
    })),
  ].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

  const { summary, runSummaries } = aggregateWorkflowReportRows(rows);

  return {
    success: true,
    data: {
      filters,
      rows,
      runSummaries,
      summary,
    },
  };
}

export async function getWorkflowForEditor(input: unknown): Promise<ActionResponse<WorkflowEditorPayload>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsRead);

  const parsed = workflowIdSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  const workflow = await prisma.workflow.findUnique({
    where: { id: parsed.data.workflowId },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      stage: true,
      version: true,
      definition: true,
      editorState: true,
      updatedAt: true,
    },
  });

  if (!workflow) {
    return { success: false, error: 'Workflow not found.' };
  }

  const definition = migrateWorkflowDefinition(workflow.definition);
  const editorState = migrateWorkflowEditorState(workflow.editorState, definition);

  return {
    success: true,
    data: {
      id: workflow.id,
      name: workflow.name,
      description: workflow.description,
      status: mapWorkflowStatus(workflow.status),
      stage: mapWorkflowStage(workflow.stage),
      version: workflow.version,
      definition,
      editorState,
      updatedAt: workflow.updatedAt,
    },
  };
}

export async function createWorkflow(input: unknown): Promise<ActionResponse<{ id: string; version: number }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

  const parsed = createWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow input.' };
  }

  const definition = createDefaultWorkflowDefinition();
  const editorState = createDefaultWorkflowEditorState(definition);

  const workflow = await prisma.workflow.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      definition,
      editorState,
      version: 1,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
      version: true,
    },
  });

  revalidatePath('/workflows');
  return { success: true, data: { id: workflow.id, version: workflow.version } };
}

export async function updateWorkflowDraft(input: unknown): Promise<ActionResponse<{ version: number; status: WorkflowStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

  const parsed = updateWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow update payload.' };
  }

  const existing = await prisma.workflow.findUnique({
    where: { id: parsed.data.workflowId },
    select: { version: true, status: true },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  if (parsed.data.baseVersion !== existing.version) {
    return { success: false, error: 'Workflow version changed on the server. Reload and try again.' };
  }

  const definitionParse = parseWorkflowDefinition(parsed.data.definition);
  const editorStateParse = parseWorkflowEditorState(parsed.data.editorState);
  if (!definitionParse.success || !editorStateParse.success) {
    return { success: false, error: 'Workflow payload is invalid.' };
  }

  const catalog = await getWorkflowEditorCatalogs();
  const validationIssues = getWorkflowBlockingIssues(definitionParse.data, catalog, 'save');
  if (validationIssues.length > 0) {
    return { success: false, error: validationIssues[0]?.message ?? 'Fix workflow errors before saving.' };
  }

  const planner = planWorkflowExecution(definitionParse.data);
  if (planner.hasCycle) {
    return { success: false, error: 'Workflow graph contains a cycle. Remove the loop before saving.' };
  }

  const next = await prisma.workflow.update({
    where: { id: parsed.data.workflowId },
    data: {
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      definition: definitionParse.data,
      editorState: editorStateParse.data,
      version: { increment: 1 },
      updatedByUserId: session.user.id,
    },
    select: {
      version: true,
      status: true,
    },
  });

  revalidatePath('/workflows');
  revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

  return {
    success: true,
    data: {
      version: next.version,
      status: mapWorkflowStatus(next.status),
    },
  };
}

const statusViewToDbValue: Record<WorkflowStatusView, 'ACTIVE' | 'INACTIVE' | 'ARCHIVE'> = {
  active: 'ACTIVE',
  inactive: 'INACTIVE',
  archive: 'ARCHIVE',
};

export async function setWorkflowStatus(input: unknown): Promise<ActionResponse<{ status: WorkflowStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

  const parsed = setWorkflowStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid workflow status update.' };
  }

  const existing = await prisma.workflow.findUnique({
    where: { id: parsed.data.workflowId },
    select: { id: true },
  });

  if (!existing) {
    return { success: false, error: 'Workflow not found.' };
  }

  const updated = await prisma.workflow.update({
    where: { id: parsed.data.workflowId },
    data: {
      status: statusViewToDbValue[parsed.data.status],
      updatedByUserId: session.user.id,
    },
    select: {
      status: true,
    },
  });

  revalidatePath('/workflows');
  revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

  return {
    success: true,
    data: {
      status: mapWorkflowStatus(updated.status),
    },
  };
}

export async function runWorkflowDryRun(input: unknown): Promise<ActionResponse<WorkflowExecutionSummary>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

  const parsed = runWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  try {
    const workflow = await prisma.workflow.findUnique({
      where: { id: parsed.data.workflowId },
      select: {
        status: true,
        definition: true,
      },
    });

    if (!workflow) {
      return { success: false, error: 'Workflow not found.' };
    }

    if (workflow.status === 'ARCHIVE') {
      return { success: false, error: 'Archived workflows cannot be tested. Reactivate the workflow first.' };
    }

    const definition = migrateWorkflowDefinition(workflow.definition);
    const catalog = await getWorkflowEditorCatalogs();
    const validationIssues = getWorkflowBlockingIssues(definition, catalog, 'run');
    if (validationIssues.length > 0) {
      return { success: false, error: validationIssues[0]?.message ?? 'Workflow cannot run yet.' };
    }

    const summary = await executeWorkflowRun({
      workflowId: parsed.data.workflowId,
      session,
      mode: 'DRY',
      isTestRun: true,
      triggerType: 'test',
    });

    revalidatePath('/workflows');
    revalidatePath('/workflows/reports');
    revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

    return {
      success: true,
      data: summary,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Workflow execution failed.',
    };
  }
}

export async function runWorkflowNow(input: unknown): Promise<ActionResponse<WorkflowExecutionSummary>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

  const parsed = runWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid workflow id.' };
  }

  try {
    const workflow = await prisma.workflow.findUnique({
      where: { id: parsed.data.workflowId },
      select: {
        status: true,
        definition: true,
      },
    });

    if (!workflow) {
      return { success: false, error: 'Workflow not found.' };
    }

    if (workflow.status === 'ARCHIVE') {
      return { success: false, error: 'Archived workflows cannot be run now. Reactivate the workflow first.' };
    }

    const definition = migrateWorkflowDefinition(workflow.definition);
    const catalog = await getWorkflowEditorCatalogs();
    const validationIssues = getWorkflowBlockingIssues(definition, catalog, 'run');
    if (validationIssues.length > 0) {
      return { success: false, error: validationIssues[0]?.message ?? 'Workflow cannot run yet.' };
    }

    const planner = planWorkflowExecution(definition);
    if (planner.hasCycle) {
      return { success: false, error: 'Workflow graph contains a cycle. Remove the loop before running.' };
    }

    const summary = await executeWorkflowRun({
      workflowId: parsed.data.workflowId,
      session,
      mode: 'DRY',
      isTestRun: false,
      triggerType: 'manual',
    });

    revalidatePath('/workflows');
    revalidatePath('/workflows/reports');
    revalidatePath(`/workflows/${parsed.data.workflowId}/edit`);

    return {
      success: true,
      data: summary,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Workflow execution failed.',
    };
  }
}
