import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { faker } from '@faker-js/faker';

type CustomerImportRecord = {
    uid: string;
    first_name: string;
    last_name: string;
    full_name: string;
    email: string;
    mobile: string;
    whatsapp: string;
    whatsapp_opted: string;
    mobile_opted: string;
    email_opted: string;
    delivery_opted: string;
    source: string;
    labels: string;
    metadata: string;
};

const CUSTOMER_COUNT = 100;
const OUTPUT_FILE_NAME = 'customers-import-data.csv';
const LABEL_POOL = [
    'mobile-users',
    'email-users',
    'vip',
    'new-customers',
    'salary-accounts',
    'loan-leads',
    'urban-segment',
    'priority-desk',
];
const SOURCE_POOL = ['CRM Import', 'Branch Upload', 'Campaign Import', 'Ops Backfill'];

faker.seed(20260517);

function escapeCsv(value: string): string {
    if (/[",\n]/.test(value)) {
        return `"${value.replaceAll('"', '""')}"`;
    }

    return value;
}

function toCsv<T extends Record<string, string>>(rows: T[]): string {
    if (rows.length === 0) {
        return '';
    }

    const headers = Object.keys(rows[0]);
    const lines = [headers.join(',')];

    for (const row of rows) {
        const values = headers.map((header) => escapeCsv(row[header] ?? ''));
        lines.push(values.join(','));
    }

    return `${lines.join('\n')}\n`;
}

function randomLabelSet(): string[] {
    const picked = faker.helpers.arrayElements(LABEL_POOL, faker.number.int({ min: 1, max: 3 }));
    return [...new Set(picked)].sort();
}

function generateCustomer(index: number): CustomerImportRecord {
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    const fullName = `${firstName} ${lastName}`;
    const mobile = faker.string.numeric(10);
    const hasSeparateWhatsapp = faker.datatype.boolean(0.35);
    const whatsapp = hasSeparateWhatsapp ? faker.string.numeric(10) : mobile;
    const mobileOpted = faker.datatype.boolean(0.72);
    const emailOpted = faker.datatype.boolean(0.64);
    const whatsappOpted = faker.datatype.boolean(0.55);
    const deliveryOpted = faker.datatype.boolean(0.48);
    const labels = randomLabelSet();
    const createdAt = faker.date.between({
        from: '2025-01-01T00:00:00.000Z',
        to: '2026-05-01T00:00:00.000Z',
    });
    const updatedAt = faker.date.between({
        from: createdAt,
        to: '2026-05-17T00:00:00.000Z',
    });

    return {
        uid: `CUST-${String(index + 1).padStart(4, '0')}`,
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        email: faker.internet.email({ firstName, lastName }).toLowerCase(),
        mobile,
        whatsapp,
        whatsapp_opted: String(whatsappOpted),
        mobile_opted: String(mobileOpted),
        email_opted: String(emailOpted),
        delivery_opted: String(deliveryOpted),
        source: faker.helpers.arrayElement(SOURCE_POOL),
        labels: labels.join('|'),
        metadata: JSON.stringify({
            segment: faker.helpers.arrayElement(['retail', 'business', 'salary', 'priority']),
            city: faker.location.city(),
            state: faker.location.state(),
            createdAt: createdAt.toISOString(),
            updatedAt: updatedAt.toISOString(),
        }),
    };
}

async function main() {
    const currentFilePath = fileURLToPath(import.meta.url);
    const scriptsDirectory = path.dirname(currentFilePath);
    const outputPath = path.join(scriptsDirectory, OUTPUT_FILE_NAME);

    const customers = Array.from({ length: CUSTOMER_COUNT }, (_, index) => generateCustomer(index));
    await writeFile(outputPath, toCsv(customers), 'utf8');

    console.info(`Generated ${customers.length} customer import rows at ${outputPath}`);
}

main().catch((error) => {
    console.error('Failed to generate customer import CSV.', error);
    process.exitCode = 1;
});