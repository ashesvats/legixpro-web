import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { faker } from '@faker-js/faker';

type CustomerRecord = {
  customer_id: string;
  account_number: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  branch: string;
  account_type: 'Savings' | 'Current';
  opening_balance: string;
  currency: string;
};

type TransactionRecord = {
  transaction_id: string;
  customer_id: string;
  account_number: string;
  transaction_date: string;
  description: string;
  reference: string;
  transaction_type: 'credit' | 'debit';
  deposit: string;
  withdrawal: string;
  balance: string;
  channel: string;
};

const CUSTOMER_COUNT = 20;
const TRANSACTIONS_PER_CUSTOMER = 50;
const CURRENCY = 'INR';

faker.seed(20260515);

function toCurrencyValue(amount: number): string {
  return amount.toFixed(2);
}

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

function generateCustomer(index: number): CustomerRecord {
  const customerId = `CUST${String(index + 1).padStart(4, '0')}`;
  const accountNumber = faker.finance.accountNumber({ length: 12 });
  const accountType = faker.helpers.arrayElement(['Savings', 'Current'] as const);
  const openingBalance = faker.number.float({ min: 15_000, max: 250_000, fractionDigits: 2 });
  const city = faker.location.city();
  const state = faker.location.state();

  return {
    customer_id: customerId,
    account_number: accountNumber,
    name: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.string.numeric(10),
    address: faker.location.streetAddress(),
    city,
    state,
    postal_code: faker.location.zipCode('######'),
    branch: `${city} ${faker.company.buzzNoun()} branch`,
    account_type: accountType,
    opening_balance: toCurrencyValue(openingBalance),
    currency: CURRENCY,
  };
}

function generateTransactions(customer: CustomerRecord): TransactionRecord[] {
  let runningBalance = Number(customer.opening_balance);

  const drafts = Array.from({ length: TRANSACTIONS_PER_CUSTOMER }, (_, index) => {
    const isCredit = faker.datatype.boolean(0.42);
    const requestedAmount = faker.number.float({ min: 250, max: 35_000, fractionDigits: 2 });
    const transactionDate = faker.date.between({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-05-15T00:00:00.000Z',
    });

    return {
      index,
      isCredit,
      requestedAmount,
      transactionDate,
      description: faker.helpers.arrayElement([
        faker.commerce.productName(),
        `${faker.company.name()} transfer`,
        `${faker.location.city()} utility payment`,
        `${faker.person.firstName()} reimbursement`,
      ]),
      reference: faker.string.alphanumeric({ length: 12, casing: 'upper' }),
      channel: faker.helpers.arrayElement(['UPI', 'NEFT', 'IMPS', 'ATM', 'BRANCH', 'CARD']),
    };
  }).sort((left, right) => left.transactionDate.getTime() - right.transactionDate.getTime());

  return drafts.map((draft) => {
    const debitAmount = draft.isCredit ? 0 : Math.min(draft.requestedAmount, Math.max(runningBalance - 500, 0));
    const creditAmount = draft.isCredit ? draft.requestedAmount : 0;

    runningBalance = Number((runningBalance + creditAmount - debitAmount).toFixed(2));

    return {
      transaction_id: `TXN-${customer.customer_id}-${String(draft.index + 1).padStart(4, '0')}`,
      customer_id: customer.customer_id,
      account_number: customer.account_number,
      transaction_date: draft.transactionDate.toISOString().slice(0, 10),
      description: draft.description,
      reference: draft.reference,
      transaction_type: draft.isCredit ? 'credit' : 'debit',
      deposit: toCurrencyValue(creditAmount),
      withdrawal: toCurrencyValue(debitAmount),
      balance: toCurrencyValue(runningBalance),
      channel: draft.channel,
    };
  });
}

async function main() {
  const currentFilePath = fileURLToPath(import.meta.url);
  const scriptsDirectory = path.dirname(currentFilePath);
  const masterCsvPath = path.join(scriptsDirectory, 'customers-master-data.csv');
  const transactionCsvPath = path.join(scriptsDirectory, 'customers-transaction-data.csv');

  const customers = Array.from({ length: CUSTOMER_COUNT }, (_, index) => generateCustomer(index));
  const transactions = customers.flatMap((customer) => generateTransactions(customer));

  await Promise.all([
    writeFile(masterCsvPath, toCsv(customers), 'utf8'),
    writeFile(transactionCsvPath, toCsv(transactions), 'utf8'),
  ]);

  console.info(`Generated ${customers.length} customer rows at ${masterCsvPath}`);
  console.info(`Generated ${transactions.length} transaction rows at ${transactionCsvPath}`);
}

main().catch((error) => {
  console.error('Failed to generate sample CSV files.', error);
  process.exitCode = 1;
});