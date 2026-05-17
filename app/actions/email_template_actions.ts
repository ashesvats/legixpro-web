'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import type {
  EmailTemplateCustomerDataInput,
  EmailTemplateRenderResult,
  EmailTemplateTemplateDataInput,
} from '@/lib/email-templates/render';
import { buildDefaultEmailTemplateCustomerData, renderEmailTemplateSource } from '@/lib/email-templates/render';
import { renderStoredEmailTemplate } from '@/lib/email-templates/service';
import type { EmailTemplatePreviewCustomer } from '@/components/email-templates/email-template-create.types';
import {
  DEFAULT_EMAIL_TEMPLATE_MJML,
  DEFAULT_EMAIL_TEMPLATE_SUBJECT,
  type EmailTemplateTemplateVariableDefinition,
  normalizeEmailTemplateTemplateVariables,
  TEMPLATE_VARIABLE_KEY_PATTERN,
} from '@/lib/email-templates/variables';

type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type EmailTemplatePreviewCustomerListResult = {
  items: EmailTemplatePreviewCustomer[];
  totalCount: number;
  search: string;
};

export type EmailTemplateListItem = {
  id: string;
  name: string;
  subject: string;
  variableKeys: string[];
  updatedAt: Date;
  updatedBy: string;
};

export type EmailTemplateEditorData = {
  id: string;
  name: string;
  subject: string;
  mjml: string;
  templateVariables: EmailTemplateTemplateVariableDefinition[];
  preview: EmailTemplateRenderResult;
};

const templateVariableSchema = z.object({
  key: z.string()
    .trim()
    .min(1, 'Variable key is required.')
    .max(60, 'Variable key is too long.')
    .regex(TEMPLATE_VARIABLE_KEY_PATTERN, 'Use letters, numbers, and underscores. Start with a letter.'),
  label: z.string().trim().min(1, 'Variable label is required.').max(80, 'Variable label is too long.'),
  type: z.enum(['string', 'url']),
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

const createEmailTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required.').max(120, 'Template name is too long.'),
  subject: z.string().trim().min(1, 'Email subject is required.').max(200, 'Email subject is too long.').optional(),
  mjml: z.string().trim().min(1, 'MJML markup is required.').max(100_000, 'MJML markup is too large.').optional(),
  templateVariables: templateVariablesSchema.optional(),
});

const updateEmailTemplateSchema = z.object({
  id: z.string().cuid(),
  name: z.string().trim().min(1, 'Template name is required.').max(120, 'Template name is too long.'),
  subject: z.string().trim().min(1, 'Email subject is required.').max(200, 'Email subject is too long.'),
  mjml: z.string().trim().min(1, 'MJML markup is required.').max(100_000, 'MJML markup is too large.'),
  templateVariables: templateVariablesSchema.default([]),
});

const templateDataSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.date(), z.null(), z.undefined()]));

const previewEmailTemplateSchema = createEmailTemplateSchema.extend({
  customerData: z.record(z.string(), z.unknown()).optional(),
  templateData: templateDataSchema.optional(),
});

const renderStoredEmailTemplateSchema = z.object({
  templateId: z.string().cuid(),
  customerData: z.record(z.string(), z.unknown()),
  templateData: templateDataSchema.optional(),
});

const getEmailTemplateEditorSchema = z.object({
  templateId: z.string().cuid(),
});

const previewCustomerListSchema = z.object({
  search: z.string().trim().max(200).optional(),
  pageSize: z.coerce.number().int().min(5).max(25).default(10),
});

function toPreviewCustomer(customer: {
  id: string;
  uid: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  mobile: string | null;
  whatsapp: string | null;
  email: string | null;
  whatsappOpted: boolean;
  mobileOpted: boolean;
  emailOpted: boolean;
  deliveryOpted: boolean;
  source: string | null;
  createdAt: Date;
  updatedAt: Date;
  metadata: unknown;
  labels: Array<{ label: { name: string } }>;
}): EmailTemplatePreviewCustomer {
  return {
    id: customer.id,
    uid: customer.uid,
    firstName: customer.firstName,
    lastName: customer.lastName,
    fullName: customer.fullName,
    mobile: customer.mobile,
    whatsapp: customer.whatsapp,
    email: customer.email,
    whatsappOpted: customer.whatsappOpted,
    mobileOpted: customer.mobileOpted,
    emailOpted: customer.emailOpted,
    deliveryOpted: customer.deliveryOpted,
    source: customer.source,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    metadata: customer.metadata && typeof customer.metadata === 'object' && !Array.isArray(customer.metadata)
      ? customer.metadata as Record<string, unknown>
      : {},
    labels: customer.labels.map((entry) => entry.label.name),
  };
}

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
  templateVariables?: EmailTemplateTemplateVariableDefinition[] | null;
  templateData?: EmailTemplateTemplateDataInput | null;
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

export async function getEmailTemplateForEditor(input: unknown): Promise<ActionResponse<EmailTemplateEditorData>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesRead);
  const parsed = getEmailTemplateEditorSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email template id.' };
  }

  const template = await prisma.emailTemplate.findUnique({
    where: {
      id: parsed.data.templateId,
    },
    select: {
      id: true,
      name: true,
      subject: true,
      mjml: true,
      templateVariables: true,
    },
  });

  if (!template) {
    return { success: false, error: 'Email template not found.' };
  }

  const templateVariables = normalizeEmailTemplateTemplateVariables(template.templateVariables);
  const preview = await tryRenderEmailTemplate({
    subject: template.subject,
    mjml: template.mjml,
    customerData: buildDefaultEmailTemplateCustomerData(),
    templateVariables,
  });

  return {
    success: true,
    data: {
      id: template.id,
      name: template.name,
      subject: template.subject,
      mjml: template.mjml,
      templateVariables,
      preview: preview.success ? preview.data : {
        subject: '',
        html: '',
        variableKeys: [],
      },
    },
  };
}

export async function listEmailTemplatePreviewCustomers(input: unknown): Promise<EmailTemplatePreviewCustomerListResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.customersRead);
  const parsed = previewCustomerListSchema.parse(input ?? {});
  const search = parsed.search?.trim() ?? '';
  const where: Prisma.CustomerWhereInput | undefined = search
    ? {
        OR: [
          { uid: { contains: search } },
          { fullName: { contains: search } },
          { email: { contains: search } },
          { mobile: { contains: search } },
          { whatsapp: { contains: search } },
        ],
      }
    : undefined;

  const [customers, totalCount] = await Promise.all([
    prisma.customer.findMany({
      where,
      select: {
        id: true,
        uid: true,
        firstName: true,
        lastName: true,
        fullName: true,
        mobile: true,
        whatsapp: true,
        email: true,
        whatsappOpted: true,
        mobileOpted: true,
        emailOpted: true,
        deliveryOpted: true,
        source: true,
        createdAt: true,
        updatedAt: true,
        metadata: true,
        labels: {
          select: {
            label: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { fullName: 'asc' }],
      take: parsed.pageSize,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    items: customers.map((customer) => toPreviewCustomer(customer)),
    totalCount,
    search,
  };
}

export async function createEmailTemplate(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesWrite);
  const parsed = createEmailTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email template input.' };
  }

  const subject = parsed.data.subject ?? DEFAULT_EMAIL_TEMPLATE_SUBJECT;
  const mjml = parsed.data.mjml ?? DEFAULT_EMAIL_TEMPLATE_MJML;
  const templateVariables = parsed.data.templateVariables ?? [];
  const preview = await tryRenderEmailTemplate({
    subject,
    mjml,
    customerData: buildDefaultEmailTemplateCustomerData(),
    templateVariables,
  });

  if (!preview.success) {
    return preview;
  }

  const template = await prisma.emailTemplate.create({
    data: {
      name: parsed.data.name,
      subject,
      mjml,
      html: preview.data.html,
      variableKeys: preview.data.variableKeys,
      templateVariables,
      createdByUserId: session.user.id,
      updatedByUserId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  revalidatePath('/email-templates');
  revalidatePath('/email-templates/create');
  revalidatePath(`/email-templates/${template.id}/edit`);

  return {
    success: true,
    data: {
      id: template.id,
    },
  };
}

export async function updateEmailTemplate(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.emailTemplatesWrite);
  const parsed = updateEmailTemplateSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid email template input.' };
  }

  const existing = await prisma.emailTemplate.findUnique({
    where: {
      id: parsed.data.id,
    },
    select: {
      id: true,
    },
  });

  if (!existing) {
    return { success: false, error: 'Email template not found.' };
  }

  const preview = await tryRenderEmailTemplate({
    subject: parsed.data.subject,
    mjml: parsed.data.mjml,
    customerData: buildDefaultEmailTemplateCustomerData(),
    templateVariables: parsed.data.templateVariables,
  });

  if (!preview.success) {
    return preview;
  }

  await prisma.emailTemplate.update({
    where: {
      id: parsed.data.id,
    },
    data: {
      name: parsed.data.name,
      subject: parsed.data.subject,
      mjml: parsed.data.mjml,
      html: preview.data.html,
      variableKeys: preview.data.variableKeys,
      templateVariables: parsed.data.templateVariables,
      updatedByUserId: session.user.id,
    },
  });

  revalidatePath('/email-templates');
  revalidatePath(`/email-templates/${parsed.data.id}/edit`);

  return {
    success: true,
    data: {
      id: parsed.data.id,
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
    subject: parsed.data.subject ?? DEFAULT_EMAIL_TEMPLATE_SUBJECT,
    mjml: parsed.data.mjml ?? DEFAULT_EMAIL_TEMPLATE_MJML,
    customerData: parsed.data.customerData as EmailTemplateCustomerDataInput | undefined,
    templateVariables: parsed.data.templateVariables,
    templateData: parsed.data.templateData,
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
      templateData: parsed.data.templateData,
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
