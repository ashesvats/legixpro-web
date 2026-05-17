'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { renderSmsTemplateSource, type SmsTemplateRenderResult } from '@/lib/sms-templates/render';
import {
  DEFAULT_SMS_TEMPLATE_BODY,
  DEFAULT_SMS_TEMPLATE_VARIABLES,
  normalizeSmsTemplateVariables,
  type SmsTemplateTemplateVariableDefinition,
} from '@/lib/sms-templates/variables';
import { TEMPLATE_VARIABLE_KEY_PATTERN } from '@/lib/email-templates/variables';

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type SmsTemplateListItem = {
  id: string;
  name: string;
  bodyPreview: string;
  variableKeys: string[];
  updatedAt: Date;
  updatedBy: string;
};

export type SmsTemplateEditorData = {
  id: string;
  name: string;
  body: string;
  templateVariables: SmsTemplateTemplateVariableDefinition[];
  preview: SmsTemplateRenderResult;
};

export type SmsTemplateViewData = SmsTemplateEditorData & {
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
};

const templateVariableSchema = z.object({
  key: z.string()
    .trim()
    .min(1, 'Variable key is required.')
    .max(60, 'Variable key is too long.')
    .regex(TEMPLATE_VARIABLE_KEY_PATTERN, 'Use letters, numbers, and underscores. Start with a letter.'),
  label: z.string().trim().min(1, 'Variable label is required.').max(80, 'Variable label is too long.'),
  type: z.enum(['string', 'url']),
  sampleValue: z.string().max(500, 'Sample value is too long.'),
});

const templateVariablesSchema = z.array(templateVariableSchema)
  .max(40, 'A template can have up to 40 template variables.')
  .superRefine((variables, context) => {
    const seenKeys = new Set<string>();

    variables.forEach((variable, index) => {
      if (seenKeys.has(variable.key)) {
        context.addIssue({
          code: 'custom',
          message: `Duplicate template variable key: ${variable.key}`,
          path: [index, 'key'],
        });
      }

      seenKeys.add(variable.key);
    });
  });

const createSmsTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required.').max(120, 'Template name is too long.'),
});

const updateSmsTemplateSchema = z.object({
  id: z.string().cuid(),
  name: z.string().trim().min(1, 'Template name is required.').max(120, 'Template name is too long.'),
  body: z.string().trim().min(1, 'SMS body is required.').max(1_000, 'SMS body is too large.'),
  templateVariables: templateVariablesSchema.default([]),
});

const smsTemplateIdSchema = z.object({
  templateId: z.string().cuid(),
});

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string }): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
}

function toBodyPreview(body: string): string {
  const normalized = body.replace(/\s+/g, ' ').trim();
  return normalized.length <= 140 ? normalized : `${normalized.slice(0, 137)}...`;
}

export async function listSmsTemplates(): Promise<SmsTemplateListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.smsTemplatesRead);

  const templates = await prisma.smsTemplate.findMany({
    select: {
      id: true,
      name: true,
      body: true,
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
    bodyPreview: toBodyPreview(template.body),
    variableKeys: Array.isArray(template.variableKeys)
      ? template.variableKeys.filter((entry): entry is string => typeof entry === 'string')
      : [],
    updatedAt: template.updatedAt,
    updatedBy: toDisplayUserName(template.updatedByUser),
  }));
}

export async function getSmsTemplateForEditor(input: unknown): Promise<ActionResponse<SmsTemplateEditorData>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.smsTemplatesRead);
  const parsed = smsTemplateIdSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid SMS template id.' };
  }

  const template = await prisma.smsTemplate.findUnique({
    where: {
      id: parsed.data.templateId,
    },
    select: {
      id: true,
      name: true,
      body: true,
      templateVariables: true,
    },
  });

  if (!template) {
    return { success: false, error: 'SMS template not found.' };
  }

  const templateVariables = normalizeSmsTemplateVariables(template.templateVariables);

  return {
    success: true,
    data: {
      id: template.id,
      name: template.name,
      body: template.body,
      templateVariables,
      preview: renderSmsTemplateSource({
        body: template.body,
        templateVariables,
      }),
    },
  };
}

export async function getSmsTemplateForView(input: unknown): Promise<ActionResponse<SmsTemplateViewData>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.smsTemplatesRead);
  const parsed = smsTemplateIdSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid SMS template id.' };
  }

  const template = await prisma.smsTemplate.findUnique({
    where: {
      id: parsed.data.templateId,
    },
    select: {
      id: true,
      name: true,
      body: true,
      templateVariables: true,
      createdAt: true,
      updatedAt: true,
      updatedByUser: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  if (!template) {
    return { success: false, error: 'SMS template not found.' };
  }

  const templateVariables = normalizeSmsTemplateVariables(template.templateVariables);

  return {
    success: true,
    data: {
      id: template.id,
      name: template.name,
      body: template.body,
      templateVariables,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
      updatedBy: toDisplayUserName(template.updatedByUser),
      preview: renderSmsTemplateSource({
        body: template.body,
        templateVariables,
      }),
    },
  };
}

export async function createSmsTemplate(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.smsTemplatesWrite);
  const parsed = createSmsTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid SMS template input.' };
  }

  const template = await prisma.smsTemplate.create({
    data: {
      name: parsed.data.name,
      body: DEFAULT_SMS_TEMPLATE_BODY,
      variableKeys: renderSmsTemplateSource({
        body: DEFAULT_SMS_TEMPLATE_BODY,
        templateVariables: DEFAULT_SMS_TEMPLATE_VARIABLES,
      }).variableKeys,
      templateVariables: DEFAULT_SMS_TEMPLATE_VARIABLES,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/sms-templates');
  revalidatePath(`/sms-templates/${template.id}`);
  revalidatePath(`/sms-templates/${template.id}/edit`);

  return {
    success: true,
    data: {
      id: template.id,
    },
  };
}

export async function updateSmsTemplate(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.smsTemplatesWrite);
  const parsed = updateSmsTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid SMS template input.' };
  }

  const existing = await prisma.smsTemplate.findUnique({
    where: {
      id: parsed.data.id,
    },
    select: {
      id: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'SMS template not found.' };
  }

  await prisma.smsTemplate.update({
    where: {
      id: parsed.data.id,
    },
    data: {
      name: parsed.data.name,
      body: parsed.data.body,
      variableKeys: renderSmsTemplateSource({
        body: parsed.data.body,
        templateVariables: parsed.data.templateVariables,
      }).variableKeys,
      templateVariables: parsed.data.templateVariables,
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath('/sms-templates');
  revalidatePath(`/sms-templates/${parsed.data.id}`);
  revalidatePath(`/sms-templates/${parsed.data.id}/edit`);

  return {
    success: true,
    data: {
      id: parsed.data.id,
    },
  };
}