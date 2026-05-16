'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import type { EmailTemplateCustomerDataInput, EmailTemplateRenderResult } from '@/lib/email-templates/render';
import { buildDefaultEmailTemplateCustomerData, renderEmailTemplateSource } from '@/lib/email-templates/render';
import { renderStoredEmailTemplate } from '@/lib/email-templates/service';

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type EmailTemplateListItem = {
  id: string;
  name: string;
  subject: string;
  variableKeys: string[];
  updatedAt: Date;
  updatedBy: string;
};

const createEmailTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required.').max(120, 'Template name is too long.'),
  subject: z.string().trim().min(1, 'Email subject is required.').max(200, 'Email subject is too long.'),
  mjml: z.string().trim().min(1, 'MJML markup is required.').max(100_000, 'MJML markup is too large.'),
});

const previewEmailTemplateSchema = createEmailTemplateSchema.extend({
  customerData: z.record(z.string(), z.unknown()).optional(),
});

const renderStoredEmailTemplateSchema = z.object({
  templateId: z.string().cuid(),
  customerData: z.record(z.string(), z.unknown()),
});

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string }): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
}

function normalizeVariableKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .sort((left, right) => left.localeCompare(right));
}

async function tryRenderEmailTemplate(input: {
  subject: string;
  mjml: string;
  customerData?: EmailTemplateCustomerDataInput | null;
}): Promise<ActionResponse<EmailTemplateRenderResult>> {
  try {
    return {
      success: true,
      data: await renderEmailTemplateSource(input),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to render email template.',
    };
  }
}

export async function listEmailTemplates(): Promise<EmailTemplateListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesRead);

  const templates = await prisma.emailTemplate.findMany({
    select: {
      id: true,
      name: true,
      subject: true,
      variableKeys: true,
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

  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    subject: template.subject,
    variableKeys: normalizeVariableKeys(template.variableKeys),
    updatedAt: template.updatedAt,
    updatedBy: toDisplayUserName(template.updatedByUser),
  }));
}

export async function createEmailTemplate(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesWrite);
  const parsed = createEmailTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email template input.' };
  }

  const preview = await tryRenderEmailTemplate({
    subject: parsed.data.subject,
    mjml: parsed.data.mjml,
    customerData: buildDefaultEmailTemplateCustomerData(),
  });

  if (!preview.success) {
    return preview;
  }

  const template = await prisma.emailTemplate.create({
    data: {
      name: parsed.data.name,
      subject: parsed.data.subject,
      mjml: parsed.data.mjml,
      html: preview.data.html,
      variableKeys: preview.data.variableKeys,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/email-templates');
  revalidatePath('/email-templates/create');

  return {
    success: true,
    data: {
      id: template.id,
    },
  };
}

export async function previewEmailTemplate(input: unknown): Promise<ActionResponse<EmailTemplateRenderResult>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesRead);
  const parsed = previewEmailTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email preview input.' };
  }

  return await tryRenderEmailTemplate({
    subject: parsed.data.subject,
    mjml: parsed.data.mjml,
    customerData: parsed.data.customerData as EmailTemplateCustomerDataInput | undefined,
  });
}

export async function renderEmailTemplateWithCustomer(input: unknown): Promise<ActionResponse<EmailTemplateRenderResult>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesRead);
  const parsed = renderStoredEmailTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email render input.' };
  }

  try {
    const rendered = await renderStoredEmailTemplate({
      templateId: parsed.data.templateId,
      customerData: parsed.data.customerData as EmailTemplateCustomerDataInput,
    });

    if (!rendered) {
      return { success: false, error: 'Email template not found.' };
    }

    return {
      success: true,
      data: rendered,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to render email template.',
    };
  }
}