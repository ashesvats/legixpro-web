import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type CustomerRow = {
    uid: string;
    full_name: string;
    email: string;
    mobile: string;
    whatsapp: string;
    whatsapp_opted: string;
    mobile_opted: string;
    email_opted: string;
    delivery_opted: string;
    source: string;
};

type TransactionRow = {
    transaction_id: string;
    customer_id: string;
    transaction_date: string;
    description: string;
    reference: string;
    transaction_type: 'credit' | 'debit';
    deposit: string;
    withdrawal: string;
    balance: string;
    channel: string;
};

const CUSTOMER: CustomerRow = {
    uid: 'CUST-0001',
    full_name: 'Asha Patel',
    email: 'asha.patel@example.com',
    mobile: '9876543210',
    whatsapp: '9876543210',
    whatsapp_opted: 'true',
    mobile_opted: 'true',
    email_opted: 'true',
    delivery_opted: 'true',
    source: 'Sample Import',
};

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

function formatAmount(value: number): string {
    return value.toFixed(2);
}

function getDaysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function generateTransactions(): TransactionRow[] {
    const rows: TransactionRow[] = [];
    let runningBalance = 15000;
    let index = 1;
    const descriptionPool = [
        'Salary deposit',
        'Utility payment',
        'Online purchase',
        'Card swipe',
        'Rent debit',
        'Fuel expense',
        'Subscription renewal',
        'Transfer received',
        'Medical bill',
        'Groceries',
    ];
    const channelPool = ['BANK', 'UPI', 'CARD', 'NEFT', 'IMPS', 'ATM'];

    for (let year = 2025; year <= 2026; year += 1) {
        for (let month = 0; month < 12; month += 1) {
            if (year === 2025 || (year === 2026 && month <= 6)) {
                const daysInMonth = getDaysInMonth(year, month);
                const monthlyTransactions = 20;

                for (let offset = 0; offset < monthlyTransactions; offset += 1) {
                    const day = Math.min(daysInMonth, Math.max(1, Math.floor(((offset + 1) * daysInMonth) / monthlyTransactions)));
                    const transactionDate = new Date(Date.UTC(year, month, day));
                    const description = descriptionPool[offset % descriptionPool.length];
                    const channel = channelPool[offset % channelPool.length];
                    const isCredit = offset % 3 !== 0;
                    const baseAmount = 1800 + month * 120 + (year - 2025) * 95 + offset * 70;
                    const amount = isCredit ? baseAmount : Math.min(1400 + month * 60 + offset * 35, baseAmount - 200);

                    if (isCredit) {
                        runningBalance = Number((runningBalance + amount).toFixed(2));
                        rows.push({
                            transaction_id: `TXN-${CUSTOMER.uid}-${String(index).padStart(4, '0')}`,
                            customer_id: CUSTOMER.uid,
                            transaction_date: transactionDate.toISOString().slice(0, 10),
                            description,
                            reference: `${description.slice(0, 3).toUpperCase()}-${transactionDate.toISOString().slice(0, 7).replace('-', '')}-${String(offset + 1).padStart(2, '0')}`,
                            transaction_type: 'credit',
                            deposit: formatAmount(amount),
                            withdrawal: '0.00',
                            balance: formatAmount(runningBalance),
                            channel,
                        });
                    } else {
                        runningBalance = Number((runningBalance - amount).toFixed(2));
                        rows.push({
                            transaction_id: `TXN-${CUSTOMER.uid}-${String(index).padStart(4, '0')}`,
                            customer_id: CUSTOMER.uid,
                            transaction_date: transactionDate.toISOString().slice(0, 10),
                            description,
                            reference: `${description.slice(0, 3).toUpperCase()}-${transactionDate.toISOString().slice(0, 7).replace('-', '')}-${String(offset + 1).padStart(2, '0')}`,
                            transaction_type: 'debit',
                            deposit: '0.00',
                            withdrawal: formatAmount(amount),
                            balance: formatAmount(runningBalance),
                            channel,
                        });
                    }

                    index += 1;
                }
            }
        }
    }

    return rows;
}

async function main() {
    const currentFilePath = fileURLToPath(import.meta.url);
    const scriptsDirectory = path.dirname(currentFilePath);
    const customerCsvPath = path.join(scriptsDirectory, 'customers-import-data.csv');
    const transactionCsvPath = path.join(scriptsDirectory, 'customers-transaction-data.csv');

    const transactions = generateTransactions();

    await Promise.all([
        writeFile(customerCsvPath, toCsv([CUSTOMER]), 'utf8'),
        writeFile(transactionCsvPath, toCsv(transactions), 'utf8'),
    ]);

    console.info(`Generated single-customer import data at ${customerCsvPath}`);
    console.info(`Generated ${transactions.length} transaction rows at ${transactionCsvPath}`);
}

main().catch((error) => {
    console.error('Failed to generate single-customer sample CSV files.', error);
    process.exitCode = 1;
});
