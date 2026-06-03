/**
 * Strict field catalogue exposed to statement templates.
 *
 * This file is owned by the Forward Deployed Engineer that ships LedgixPro with a
 * specific bank. The catalogue determines:
 *
 * - which variable paths appear inside the statement template editor
 *   (`customer.<field>` and `transactions.0.<field>`)
 * - the sample preview data shown in the editor and used by the DSL validator
 *
 * Update this file whenever the Customer or Transaction Prisma columns change,
 * or when a bank-specific deployment needs to surface an additional field that
 * the FDE has already wired into the CSV import pipeline.
 *
 * Keep entries aligned with `prisma/schema.prisma`. The application code reads
 * these arrays directly; there is no runtime configuration screen.
 */

export type TemplateFieldType =
    | 'string'
    | 'number'
    | 'boolean'
    | 'date'
    | 'datetime'
    | 'json';

export type TemplateField = {
    /** Property name as it appears under `customer.<key>` or `transactions.0.<key>`. */
    key: string;
    /** Human label rendered in the variables panel. */
    label: string;
    /** Logical type used for variable hints and sample data generation. */
    type: TemplateFieldType;
    /** Optional sample value used when seeding preview data. */
    sample?: string | number | boolean;
};

export const customerFields = [
    { key: 'uid', label: 'Customer UID', type: 'string', sample: 'CUST000001' },
    { key: 'fullName', label: 'Full Name', type: 'string', sample: 'John Doe' },
    { key: 'firstName', label: 'First Name', type: 'string', sample: 'John' },
    { key: 'lastName', label: 'Last Name', type: 'string', sample: 'Doe' },
    { key: 'email', label: 'Email', type: 'string', sample: 'john.doe@example.com' },
    { key: 'mobile', label: 'Mobile', type: 'string', sample: '+91 90000 00001' },
    { key: 'whatsapp', label: 'WhatsApp', type: 'string', sample: '+91 90000 00001' },
    { key: 'emailOpted', label: 'Email Opted-In', type: 'boolean', sample: true },
    { key: 'mobileOpted', label: 'Mobile Opted-In', type: 'boolean', sample: true },
    { key: 'whatsappOpted', label: 'WhatsApp Opted-In', type: 'boolean', sample: false },
    { key: 'deliveryOpted', label: 'Delivery Opted-In', type: 'boolean', sample: true },
    { key: 'source', label: 'Source', type: 'string', sample: 'csv-import' },
] as const satisfies readonly TemplateField[];

export const transactionFields = [
    { key: 'customerUid', label: 'Customer UID', type: 'string', sample: 'CUST000001' },
    { key: 'transactionDate', label: 'Transaction Date', type: 'date', sample: '2026-04-15' },
    { key: 'description', label: 'Description', type: 'string', sample: 'UPI Payment' },
    { key: 'referenceNumber', label: 'Reference Number', type: 'string', sample: 'UTR1234567890' },
] as const satisfies readonly TemplateField[];

export type CustomerFieldKey = (typeof customerFields)[number]['key'];
export type TransactionFieldKey = (typeof transactionFields)[number]['key'];

function buildSampleRecord(fields: readonly TemplateField[], overrides: Record<string, unknown> = {}) {
    const record: Record<string, unknown> = {};

    for (const field of fields) {
        record[field.key] = overrides[field.key] ?? field.sample ?? null;
    }

    return record;
}

/**
 * Default sample statement data used by the template editor preview pane.
 *
 * The data mirrors the runtime contract used when a real statement is rendered:
 * `customer` is a single object and `transactions` is an array.
 */
export function buildSampleStatementData() {
    const customer = buildSampleRecord(customerFields);

    const transactions = [
        buildSampleRecord(transactionFields, {
            transactionDate: '2026-04-02',
            description: 'UPI Payment to Amazon',
            referenceNumber: 'UPI123456',
        }),
        buildSampleRecord(transactionFields, {
            transactionDate: '2026-04-05',
            description: 'Salary Credit',
            referenceNumber: 'SAL20260405',
        }),
        buildSampleRecord(transactionFields, {
            transactionDate: '2026-04-10',
            description: 'ATM Withdrawal',
            referenceNumber: 'ATM458796',
        }),
    ];

    return {
        globals: {
            bank_name: 'Demo Bank',
            bank_tagline: 'Your Trust. Our Commitment.',
            bank_address: '123 Finance Street, Mumbai 400001',
            bank_phone: '1800-123-4567',
            bank_email: 'support@demobank.com',
        },
        statement_period: '01 Apr 2026 - 30 Apr 2026',
        customer,
        transactions,
    };
}
