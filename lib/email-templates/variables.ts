export type EmailTemplateVariableDefinition = {
  key: string;
  label: string;
  description: string;
  example: string;
};

export type EmailTemplateVariableType = 'string' | 'url';

export type EmailTemplateTemplateVariableDefinition = {
  key: string;
  label: string;
  type: EmailTemplateVariableType;
};

export const DEFAULT_EMAIL_TEMPLATE_SUBJECT = 'Monthly statement for {{customer.fullName}}';

export const DEFAULT_EMAIL_TEMPLATE_MJML = `<mjml>
  <mj-body background-color="#f5f7fb">
    <mj-section padding="24px 0">
      <mj-column>
        <mj-text align="center" font-size="28px" font-weight="700" color="#0f172a">
          LedgixPro Statement Delivery
        </mj-text>
        <mj-text align="center" color="#475569" font-size="15px">
          Account update for {{customer.fullName}}
        </mj-text>
      </mj-column>
    </mj-section>

    <mj-section background-color="#ffffff" border-radius="16px" padding="24px">
      <mj-column>
        <mj-text font-size="18px" font-weight="700" color="#0f172a">
          Hello {{customer.firstName}},
        </mj-text>
        <mj-text color="#334155" font-size="15px" line-height="24px">
          Your statement for account {{customer.uid}} is ready. We have this email on file as {{customer.email}}.
        </mj-text>
        <mj-divider border-color="#e2e8f0" />
        <mj-text color="#475569" font-size="14px">
          Mobile: {{customer.mobile}}
        </mj-text>
        <mj-button background-color="#0f172a" color="#ffffff" border-radius="999px">
          View Statement
        </mj-button>
      </mj-column>
    </mj-section>
  </mj-body>
</mjml>`;

export const EMAIL_TEMPLATE_VARIABLES: EmailTemplateVariableDefinition[] = [
  {
    key: 'customer.uid',
    label: 'Business UID',
    description: 'Unique customer or account identifier used by imports and communication templates.',
    example: 'CUST-100245',
  },
  {
    key: 'customer.firstName',
    label: 'First Name',
    description: 'Customer first name.',
    example: 'Aarav',
  },
  {
    key: 'customer.lastName',
    label: 'Last Name',
    description: 'Customer last name.',
    example: 'Sharma',
  },
  {
    key: 'customer.fullName',
    label: 'Full Name',
    description: 'Normalized display name used across the customer workspace.',
    example: 'Aarav Sharma',
  },
  {
    key: 'customer.email',
    label: 'Email',
    description: 'Primary email address stored on the customer record.',
    example: 'aarav@example.com',
  },
  {
    key: 'customer.mobile',
    label: 'Mobile',
    description: 'Primary mobile number.',
    example: '+91 98765 43210',
  },
  {
    key: 'customer.whatsapp',
    label: 'WhatsApp',
    description: 'WhatsApp contact number if present.',
    example: '+91 98765 43210',
  },
];

const SUPPORTED_VARIABLE_KEYS = new Set(
  EMAIL_TEMPLATE_VARIABLES.filter((entry) => !entry.key.includes('<key>')).map((entry) => entry.key),
);

const VARIABLE_PATTERN = /{{\s*([a-zA-Z0-9_.]+)\s*}}/g;

export const TEMPLATE_VARIABLE_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*$/;

export function toTemplateVariablePath(key: string): string {
  return `template.${key}`;
}

export function normalizeEmailTemplateTemplateVariables(raw: unknown): EmailTemplateTemplateVariableDefinition[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const seenKeys = new Set<string>();
  const variables: EmailTemplateTemplateVariableDefinition[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const key = typeof candidate.key === 'string' ? candidate.key.trim() : '';
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const type = candidate.type === 'url' ? 'url' : candidate.type === 'string' ? 'string' : null;

    if (!TEMPLATE_VARIABLE_KEY_PATTERN.test(key) || !label || !type || seenKeys.has(key)) {
      continue;
    }

    seenKeys.add(key);
    variables.push({ key, label, type });
  }

  return variables.sort((left, right) => left.key.localeCompare(right.key));
}

export function extractEmailTemplateVariableKeys(...sources: string[]): string[] {
  const keys = new Set<string>();

  for (const source of sources) {
    for (const match of source.matchAll(VARIABLE_PATTERN)) {
      const key = match[1]?.trim();
      if (key) {
        keys.add(key);
      }
    }
  }

  return [...keys].sort((left, right) => left.localeCompare(right));
}

export function isSupportedEmailTemplateVariable(
  key: string,
  templateVariables: EmailTemplateTemplateVariableDefinition[] = [],
): boolean {
  if (SUPPORTED_VARIABLE_KEYS.has(key)) {
    return true;
  }

  return templateVariables.some((variable) => toTemplateVariablePath(variable.key) === key);
}

export function findUnsupportedEmailTemplateVariables(
  keys: string[],
  templateVariables: EmailTemplateTemplateVariableDefinition[] = [],
): string[] {
  return keys.filter((key) => !isSupportedEmailTemplateVariable(key, templateVariables));
}
