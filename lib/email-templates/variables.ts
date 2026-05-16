export type EmailTemplateVariableDefinition = {
  key: string;
  label: string;
  description: string;
  example: string;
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
          Source: {{customer.source}}
        </mj-text>
        <mj-text color="#475569" font-size="14px">
          Labels: {{customer.labelNames}}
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
    key: 'customer.id',
    label: 'Customer ID',
    description: 'Internal database identifier for the customer record.',
    example: 'cm8emailtpl001',
  },
  {
    key: 'customer.uid',
    label: 'Business UID',
    description: 'Unique customer or account identifier used by imports and workflows.',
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
  {
    key: 'customer.source',
    label: 'Source',
    description: 'Origin or import source stored for the customer.',
    example: 'icici-master-import',
  },
  {
    key: 'customer.labelNames',
    label: 'Label Names',
    description: 'Comma-separated list of customer label names.',
    example: 'premium, monthly',
  },
  {
    key: 'customer.emailOpted',
    label: 'Email Opted',
    description: 'Boolean opt-in flag for email delivery.',
    example: 'true',
  },
  {
    key: 'customer.mobileOpted',
    label: 'Mobile Opted',
    description: 'Boolean opt-in flag for SMS or mobile delivery.',
    example: 'false',
  },
  {
    key: 'customer.whatsappOpted',
    label: 'WhatsApp Opted',
    description: 'Boolean opt-in flag for WhatsApp delivery.',
    example: 'false',
  },
  {
    key: 'customer.deliveryOpted',
    label: 'Delivery Opted',
    description: 'General delivery eligibility flag.',
    example: 'true',
  },
  {
    key: 'customer.createdAt',
    label: 'Created At',
    description: 'Customer creation timestamp in ISO format.',
    example: '2026-05-17T10:30:00.000Z',
  },
  {
    key: 'customer.updatedAt',
    label: 'Updated At',
    description: 'Customer update timestamp in ISO format.',
    example: '2026-05-17T10:45:00.000Z',
  },
  {
    key: 'customer.metadata',
    label: 'Metadata Object',
    description: 'Root JSON metadata object attached to the customer record.',
    example: '{"branch":"Ahmedabad Main"}',
  },
  {
    key: 'customer.metadata.<key>',
    label: 'Metadata Field',
    description: 'Use any nested metadata path stored in the customer metadata object.',
    example: 'customer.metadata.branch',
  },
];

const SUPPORTED_VARIABLE_KEYS = new Set(
  EMAIL_TEMPLATE_VARIABLES.filter((entry) => !entry.key.includes('<key>')).map((entry) => entry.key),
);

const VARIABLE_PATTERN = /{{\s*([a-zA-Z0-9_.]+)\s*}}/g;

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

export function isSupportedEmailTemplateVariable(key: string): boolean {
  if (SUPPORTED_VARIABLE_KEYS.has(key)) {
    return true;
  }

  return /^customer\.metadata(?:\.[a-zA-Z0-9_-]+)*$/.test(key);
}

export function findUnsupportedEmailTemplateVariables(keys: string[]): string[] {
  return keys.filter((key) => !isSupportedEmailTemplateVariable(key));
}