import { EMAIL_TEMPLATE_VARIABLES, TEMPLATE_VARIABLE_KEY_PATTERN } from '@/lib/email-templates/variables';

export type SmsTemplateVariableType = 'string' | 'url';

export type SmsTemplateTemplateVariableDefinition = {
  key: string;
  label: string;
  type: SmsTemplateVariableType;
  sampleValue: string;
};

export const DEFAULT_SMS_TEMPLATE_BODY =
  'Hi {{customer.firstName}}, your account {{customer.uid}} statement is ready. Open {{template.statement_link}} before {{template.expiry_date}}.';

export const DEFAULT_SMS_TEMPLATE_VARIABLES: SmsTemplateTemplateVariableDefinition[] = [
  {
    key: 'statement_link',
    label: 'Statement Link',
    type: 'url',
    sampleValue: 'https://ledgixpro.app/statements/may-2026',
  },
  {
    key: 'expiry_date',
    label: 'Expiry Date',
    type: 'string',
    sampleValue: '31 May 2026',
  },
];

const VARIABLE_PATTERN = /{{\s*([a-zA-Z0-9_.]+)\s*}}/g;

export function normalizeSmsTemplateVariableKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+/, '')
    .replace(/_+$/, '');
}

export function normalizeSmsTemplateVariables(raw: unknown): SmsTemplateTemplateVariableDefinition[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seenKeys = new Set<string>();
  const variables: SmsTemplateTemplateVariableDefinition[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const key = typeof candidate.key === 'string' ? candidate.key.trim() : '';
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const type = candidate.type === 'url' ? 'url' : candidate.type === 'string' ? 'string' : null;
    const sampleValue = typeof candidate.sampleValue === 'string' ? candidate.sampleValue.trim() : '';

    if (!TEMPLATE_VARIABLE_KEY_PATTERN.test(key) || !label || !type || seenKeys.has(key)) {
      continue;
    }

    seenKeys.add(key);
    variables.push({ key, label, type, sampleValue });
  }

  return variables.sort((left, right) => left.key.localeCompare(right.key));
}

export function extractSmsTemplateVariableKeys(body: string): string[] {
  const keys = new Set<string>();

  for (const match of body.matchAll(VARIABLE_PATTERN)) {
    const key = match[1]?.trim();
    if (key) {
      keys.add(key);
    }
  }

  return [...keys].sort((left, right) => left.localeCompare(right));
}

export function buildDefaultSmsTemplateCustomerData(): Record<string, string> {
  return Object.fromEntries(EMAIL_TEMPLATE_VARIABLES.map((entry) => [entry.key, entry.example]));
}