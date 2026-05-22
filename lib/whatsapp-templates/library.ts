export type WhatsAppTemplateVariableType = 'string' | 'url';

export type WhatsAppTemplateVariable = {
    key: string;
    label: string;
    type: WhatsAppTemplateVariableType;
    value: string;
};

export type WhatsAppLibraryTemplate = {
    id: string;
    name: string;
    category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
    language: string;
    status: 'Approved' | 'Pending';
    body: string;
    description: string;
    updatedAt: Date;
    updatedBy: string;
    templateVariables: WhatsAppTemplateVariable[];
};

export const SAMPLE_CUSTOMER_VALUES: Record<string, string> = {
    'customer.uid': 'CUST-100245',
    'customer.firstName': 'Aarav',
    'customer.lastName': 'Sharma',
    'customer.fullName': 'Aarav Sharma',
    'customer.email': 'aarav@example.com',
    'customer.mobile': '+91 98765 43210',
    'customer.whatsapp': '+91 98765 43210',
};

const WHATSAPP_LIBRARY_TEMPLATES: WhatsAppLibraryTemplate[] = [
    {
        id: 'monthly_statement_ready',
        name: 'Monthly Statement Ready',
        category: 'UTILITY',
        language: 'en_US',
        status: 'Approved',
        body: 'Hi {{1}}, your monthly statement for account {{2}} is ready. Download it here: {{3}}',
        description: 'Used for scheduled statement delivery workflows after monthly statement generation is complete.',
        updatedAt: new Date('2026-05-15T10:15:00.000Z'),
        updatedBy: 'Operations Team',
        templateVariables: [
            {
                key: 'statement_link',
                label: 'Statement Link',
                type: 'url',
                value: 'https://ledgixpro.app/statements/may-2026',
            },
        ],
    },
    {
        id: 'payment_reminder',
        name: 'Payment Reminder',
        category: 'UTILITY',
        language: 'en_US',
        status: 'Approved',
        body: 'Hello {{1}}, your payment for {{2}} is pending. Pay before {{3}} using {{4}}',
        description: 'Designed for collections follow-up with a customer identifier, due date, and payment link.',
        updatedAt: new Date('2026-05-12T06:45:00.000Z'),
        updatedBy: 'Collections Desk',
        templateVariables: [
            {
                key: 'payment_link',
                label: 'Payment Link',
                type: 'url',
                value: 'https://pay.ledgixpro.app/invoice/INV-1002',
            },
            {
                key: 'due_date',
                label: 'Due Date',
                type: 'string',
                value: '31 May 2026',
            },
        ],
    },
    {
        id: 'delivery_update',
        name: 'Delivery Update',
        category: 'MARKETING',
        language: 'en_IN',
        status: 'Pending',
        body: 'Hi {{1}}, your latest delivery status is {{2}}. Track details here: {{3}}',
        description: 'A marketing-facing template used to share order movement updates and a tracking link.',
        updatedAt: new Date('2026-05-10T13:20:00.000Z'),
        updatedBy: 'Campaign Ops',
        templateVariables: [
            {
                key: 'delivery_status',
                label: 'Delivery Status',
                type: 'string',
                value: 'In transit',
            },
            {
                key: 'tracking_link',
                label: 'Tracking Link',
                type: 'url',
                value: 'https://track.ledgixpro.app/waybill/WB-32122',
            },
        ],
    },
];

export function listWhatsAppTemplates(): WhatsAppLibraryTemplate[] {
    return WHATSAPP_LIBRARY_TEMPLATES;
}

export function getWhatsAppTemplateById(templateId: string): WhatsAppLibraryTemplate | null {
    return WHATSAPP_LIBRARY_TEMPLATES.find((template) => template.id === templateId) ?? null;
}

export function extractWhatsAppPlaceholderTokens(body: string): string[] {
    const tokens = new Set<string>();

    for (const match of body.matchAll(/{{\s*(\d+)\s*}}/g)) {
        if (match[1]) {
            tokens.add(match[1]);
        }
    }

    return [...tokens].sort((left, right) => Number(left) - Number(right));
}

export function createDefaultWhatsAppPlaceholderMapping(
    template: WhatsAppLibraryTemplate,
): Record<string, string> {
    const tokens = extractWhatsAppPlaceholderTokens(template.body);
    const defaults = [
        'customer.fullName',
        'customer.uid',
        'customer.mobile',
        ...template.templateVariables.map((entry) => `template.${entry.key}`),
        'customer.email',
        'customer.whatsapp',
    ];

    return Object.fromEntries(
        tokens.map((token, index) => [token, defaults[index] ?? defaults[0] ?? 'customer.fullName']),
    );
}

export function resolveWhatsAppMappedValue(
    path: string,
    template: WhatsAppLibraryTemplate,
): string {
    if (path.startsWith('customer.')) {
        return SAMPLE_CUSTOMER_VALUES[path] ?? '';
    }

    if (path.startsWith('template.')) {
        const key = path.slice('template.'.length);
        return template.templateVariables.find((entry) => entry.key === key)?.value ?? '';
    }

    return '';
}

export function renderWhatsAppTemplate(
    body: string,
    mapping: Record<string, string>,
    template: WhatsAppLibraryTemplate,
): string {
    return body.replace(/{{\s*(\d+)\s*}}/g, (_match, token: string) => {
        const mappedPath = mapping[token];
        if (!mappedPath) {
            return '';
        }

        return resolveWhatsAppMappedValue(mappedPath, template);
    });
}