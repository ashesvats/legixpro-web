'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAccessPolicy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { blankTemplate, sampleData } from '@/components/template/editor/samples';
import { parseDsl } from '@/components/template/editor/dsl/parser';
import { validateAst } from '@/components/template/editor/dsl/validator';
import type { StatementData } from '@/components/template/editor/dsl/types';

const createTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required').max(120, 'Template name is too long.'),
  labels: z.array(z.string().trim().min(1).max(40)).min(1, 'At least one label is required.').max(10),
});

const templateIdSchema = z.object({
  templateId: z.string().cuid(),
});

const updateTemplateSchema = z.object({
  templateId: z.string().cuid(),
  source: z.string().min(1, 'Template source is required.'),
  dataSource: z.string().min(2, 'Template sample data is required.'),
  baseVersion: z.number().int().positive(),
});

export type TemplateStatusView = 'draft' | 'pending_approval' | 'published' | 'archived';

export type TemplateListItem = {
  id: string;
  name: string;
  labels: string[];
  status: TemplateStatusView;
  version: number;
  updatedAt: Date;
  publishedAt: Date | null;
  updatedBy: string;
};

export type TemplateEditorPayload = {
  id: string;
  name: string;
  labels: string[];
  status: TemplateStatusView;
  version: number;
  source: string;
  dataSource: string;
  updatedAt: Date;
};

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

function parseStatementData(dataSource: string): { data: StatementData | null; hasError: boolean } {
  try {
    return {
      data: JSON.parse(dataSource) as StatementData,
      hasError: false,
    };
  } catch {
    return {
      data: null,
      hasError: true,
    };
  }
}

function hasTemplateValidationErrors(source: string, dataSource: string): boolean {
  const parsedData = parseStatementData(dataSource);
  if (parsedData.hasError || !parsedData.data) {
    return true;
  }

  const parsedDsl = parseDsl(source);
  const validationDiagnostics = validateAst(parsedDsl.ast, parsedData.data);

  return [...parsedDsl.diagnostics, ...validationDiagnostics].some((diagnostic) => diagnostic.severity === 'error');
}

function normalizeLabels(rawLabels: unknown): string[] {
  if (!Array.isArray(rawLabels)) {
    return [];
  }

  return rawLabels
    .filter((label): label is string => typeof label === 'string')
    .map((label) => label.trim())
    .filter((label) => label.length > 0);
}

function mapTemplateStatus(status: string): TemplateStatusView {
  switch (status) {
    case 'PENDING_APPROVAL':
      return 'pending_approval';
    case 'PUBLISHED':
      return 'published';
    case 'ARCHIVED':
      return 'archived';
    default:
      return 'draft';
  }
}

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string }): string {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return fullName.length > 0 ? fullName : user.email;
}

export async function listTemplates(): Promise<TemplateListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.templatesRead);

  const templates = await prisma.template.findMany({
    select: {
      id: true,
      name: true,
      labels: true,
      status: true,
      version: true,
      updatedAt: true,
      publishedAt: true,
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

  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    labels: normalizeLabels(template.labels),
    status: mapTemplateStatus(template.status),
    version: template.version,
    updatedAt: template.updatedAt,
    publishedAt: template.publishedAt,
    updatedBy: toDisplayUserName(template.updatedByUser),
  }));
}

export async function getTemplateForEditor(input: unknown): Promise<ActionResponse<TemplateEditorPayload>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.templatesRead);

  const parsed = templateIdSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid template id.' };
  }

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.templateId },
    select: {
      id: true,
      name: true,
      labels: true,
      status: true,
      version: true,
      source: true,
      dataSource: true,
      updatedAt: true,
    },
  });

  if (!template) {
    return { success: false, error: 'Template not found.' };
  }

  return {
    success: true,
    data: {
      id: template.id,
      name: template.name,
      labels: normalizeLabels(template.labels),
      status: mapTemplateStatus(template.status),
      version: template.version,
      source: template.source,
      dataSource: template.dataSource,
      updatedAt: template.updatedAt,
    },
  };
}

export async function createTemplate(input: unknown): Promise<ActionResponse<{ id: string; version: number }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.templatesWrite);

  const parsed = createTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid template input.' };
  }

  const template = await prisma.template.create({
    data: {
      name: parsed.data.name,
      labels: parsed.data.labels,
      source: blankTemplate,
      dataSource: JSON.stringify(sampleData, null, 2),
      status: 'DRAFT',
      version: 1,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
      version: true,
    },
  });

  revalidatePath('/statement-template');
  return { success: true, data: { id: template.id, version: template.version } };
}

export async function updateTemplateDraft(input: unknown): Promise<ActionResponse<{ version: number; status: TemplateStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.templatesWrite);

  const parsed = updateTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid template update payload.' };
  }

  const existing = await prisma.template.findUnique({
    where: { id: parsed.data.templateId },
    select: { version: true, status: true, source: true, dataSource: true },
  });

  if (!existing) {
    return { success: false, error: 'Template not found.' };
  }

  if (parsed.data.baseVersion !== existing.version) {
    return { success: false, error: `Template version changed on server. Reload and try again.` };
  }

  if (hasTemplateValidationErrors(parsed.data.source, parsed.data.dataSource)) {
    return { success: false, error: 'Fix template errors before saving.' };
  }

  const hasChanges = existing.source !== parsed.data.source || existing.dataSource !== parsed.data.dataSource;
  if (!hasChanges) {
    if (existing.status === 'PUBLISHED') {
      return { success: false, error: 'Published version is unchanged. Start editing before creating a new draft.' };
    }

    return { success: false, error: 'No changes to save.' };
  }

  const next = await prisma.template.update({
    where: { id: parsed.data.templateId },
    data: {
      source: parsed.data.source,
      dataSource: parsed.data.dataSource,
      status: 'DRAFT',
      version: existing.version + 1,
      approvalRequestedAt: null,
      approvedAt: null,
      publishedAt: null,
      updatedByUserId: session.user.id,
    },
    select: {
      version: true,
      status: true,
    },
  });

  revalidatePath('/statement-template');
  revalidatePath(`/statement-template/${parsed.data.templateId}/edit`);

  return {
    success: true,
    data: {
      version: next.version,
      status: mapTemplateStatus(next.status),
    },
  };
}

export async function requestTemplateApproval(input: unknown): Promise<ActionResponse<{ status: TemplateStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.templatesWrite);

  const parsed = templateIdSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid template id.' };
  }

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.templateId },
    select: { id: true, status: true },
  });

  if (!template) {
    return { success: false, error: 'Template not found.' };
  }

  if (template.status !== 'DRAFT') {
    return { success: false, error: 'Only draft templates can be submitted for approval.' };
  }

  const updated = await prisma.template.update({
    where: { id: parsed.data.templateId },
    data: {
      status: 'PENDING_APPROVAL',
      approvalRequestedAt: new Date(),
      updatedByUserId: session.user.id,
    },
    select: { status: true },
  });

  revalidatePath('/statement-template');
  revalidatePath(`/statement-template/${parsed.data.templateId}/edit`);

  return { success: true, data: { status: mapTemplateStatus(updated.status) } };
}

export async function approveTemplate(input: unknown): Promise<ActionResponse<{ status: TemplateStatusView }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.templatesWrite);

  const parsed = templateIdSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid template id.' };
  }

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.templateId },
    select: { id: true, status: true },
  });

  if (!template) {
    return { success: false, error: 'Template not found.' };
  }

  if (template.status !== 'PENDING_APPROVAL') {
    return { success: false, error: 'Template must be pending approval before publishing.' };
  }

  const now = new Date();
  const updated = await prisma.template.update({
    where: { id: parsed.data.templateId },
    data: {
      status: 'PUBLISHED',
      approvedAt: now,
      publishedAt: now,
      updatedByUserId: session.user.id,
    },
    select: { status: true },
  });

  revalidatePath('/statement-template');
  revalidatePath(`/statement-template/${parsed.data.templateId}/edit`);

  return { success: true, data: { status: mapTemplateStatus(updated.status) } };
}
