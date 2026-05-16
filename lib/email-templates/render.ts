import mjml2html from 'mjml';
import {
  DEFAULT_EMAIL_TEMPLATE_SUBJECT,
  DEFAULT_EMAIL_TEMPLATE_MJML,
  extractEmailTemplateVariableKeys,
  findUnsupportedEmailTemplateVariables,
} from '@/lib/email-templates/variables';

export type EmailTemplateCustomerDataInput = {
  id?: string | null;
  uid?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  mobile?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  whatsappOpted?: boolean | null;
  mobileOpted?: boolean | null;
  emailOpted?: boolean | null;
  deliveryOpted?: boolean | null;
  source?: string | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
  metadata?: Record<string, unknown> | null;
  labels?: Array<string | { name?: string | null }> | null;
};

export type EmailTemplateRenderResult = {
  subject: string;
  html: string;
  variableKeys: string[];
};

type EmailTemplateRenderContext = {
  customer: {
    id: string;
    uid: string;
    firstName: string;
    lastName: string;
    fullName: string;
    mobile: string;
    whatsapp: string;
    email: string;
    whatsappOpted: boolean;
    mobileOpted: boolean;
    emailOpted: boolean;
    deliveryOpted: boolean;
    source: string;
    createdAt: string;
    updatedAt: string;
    labelNames: string;
    metadata: Record<string, unknown>;
  };
};

function toIsoString(value: string | Date | null | undefined): string {
  if (!value) {
    return '';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function toLabelNames(labels: EmailTemplateCustomerDataInput['labels']): string {
  if (!labels || labels.length === 0) {
    return '';
  }

  return labels
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry.trim();
      }

      return entry.name?.trim() ?? '';
    })
    .filter((entry) => entry.length > 0)
    .join(', ');
}

export function normalizeEmailTemplateCustomerData(input?: EmailTemplateCustomerDataInput | null): EmailTemplateRenderContext {
  const firstName = input?.firstName?.trim() ?? '';
  const lastName = input?.lastName?.trim() ?? '';
  const fullName = input?.fullName?.trim() || [firstName, lastName].filter(Boolean).join(' ').trim();

  return {
    customer: {
      id: input?.id?.trim() ?? '',
      uid: input?.uid?.trim() ?? '',
      firstName,
      lastName,
      fullName,
      mobile: input?.mobile?.trim() ?? '',
      whatsapp: input?.whatsapp?.trim() ?? '',
      email: input?.email?.trim() ?? '',
      whatsappOpted: input?.whatsappOpted === true,
      mobileOpted: input?.mobileOpted === true,
      emailOpted: input?.emailOpted === true,
      deliveryOpted: input?.deliveryOpted === true,
      source: input?.source?.trim() ?? '',
      createdAt: toIsoString(input?.createdAt),
      updatedAt: toIsoString(input?.updatedAt),
      labelNames: toLabelNames(input?.labels),
      metadata: input?.metadata ?? {},
    },
  };
}

export function buildDefaultEmailTemplateCustomerData(): EmailTemplateCustomerDataInput {
  return {
    id: 'sample-customer-id',
    uid: 'CUST-100245',
    firstName: 'Aarav',
    lastName: 'Sharma',
    fullName: 'Aarav Sharma',
    mobile: '+91 98765 43210',
    whatsapp: '+91 98765 43210',
    email: 'aarav@example.com',
    whatsappOpted: false,
    mobileOpted: true,
    emailOpted: true,
    deliveryOpted: true,
    source: 'monthly-import',
    createdAt: '2026-05-17T10:30:00.000Z',
    updatedAt: '2026-05-17T10:45:00.000Z',
    metadata: {
      branch: 'Ahmedabad Main',
      accountManager: 'Priya Desai',
    },
    labels: ['premium', 'monthly'],
  };
}

function resolvePathValue(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, segment) => {
    if (current === null || current === undefined) {
      return undefined;
    }

    if (typeof current !== 'object') {
      return undefined;
    }

    return (current as Record<string, unknown>)[segment];
  }, source);
}

function toTemplateValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((entry) => toTemplateValue(entry)).filter(Boolean).join(', ');
  }

  return JSON.stringify(value);
}

function substituteTemplateVariables(source: string, context: EmailTemplateRenderContext): string {
  return source.replace(/{{\s*([a-zA-Z0-9_.]+)\s*}}/g, (_match, key: string) => {
    const value = resolvePathValue(context, key);
    return toTemplateValue(value);
  });
}

export async function renderEmailTemplateSource(input: {
  subject?: string;
  mjml?: string;
  customerData?: EmailTemplateCustomerDataInput | null;
}): Promise<EmailTemplateRenderResult> {
  const subject = input.subject?.trim() || DEFAULT_EMAIL_TEMPLATE_SUBJECT;
  const mjml = input.mjml?.trim() || DEFAULT_EMAIL_TEMPLATE_MJML;
  const variableKeys = extractEmailTemplateVariableKeys(subject, mjml);
  const unsupportedKeys = findUnsupportedEmailTemplateVariables(variableKeys);

  if (unsupportedKeys.length > 0) {
    throw new Error(`Unsupported variables: ${unsupportedKeys.join(', ')}`);
  }

  const context = normalizeEmailTemplateCustomerData(input.customerData);
  const renderedSubject = substituteTemplateVariables(subject, context);
  const renderedMjml = substituteTemplateVariables(mjml, context);
  const rendered = await mjml2html(renderedMjml, {
    validationLevel: 'strict',
    keepComments: false,
  });
  const renderErrors = Array.isArray(rendered.errors) ? rendered.errors : [];

  if (renderErrors.length > 0) {
    throw new Error(renderErrors.map((error) => error.formattedMessage || error.message).join('\n'));
  }

  return {
    subject: renderedSubject,
    html: rendered.html ?? '',
    variableKeys,
  };
}