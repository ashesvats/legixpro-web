import { readFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CustomerCsvRow = {
  uid: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  mobile: string;
  whatsapp: string;
  whatsappOpted: boolean;
  mobileOpted: boolean;
  emailOpted: boolean;
  deliveryOpted: boolean;
  source: string;
  labels: string[];
  metadata: Record<string, unknown>;
};

export type TransactionCsvRow = {
  transactionId: string;
  customerUid: string;
  accountNumber: string;
  transactionDate: string;
  description: string;
  reference: string;
  transactionType: string;
  deposit: number;
  withdrawal: number;
  balance: number;
  channel: string;
};

// ---------------------------------------------------------------------------
// CSV parser
// ---------------------------------------------------------------------------

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        fields.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }
  fields.push(current);
  return fields;
}

function parseCsv(content: string): Record<string, string>[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const headers = parseCsvLine(lines[0]!);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]!);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]!] = values[j] ?? "";
    }
    rows.push(row);
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Normalise customer UID — CSVs use both "CUST-0001" and "CUST0001"
// ---------------------------------------------------------------------------

function normalizeCustomerUid(uid: string): string {
  // Store UIDs without hyphens so both CSVs resolve to the same value
  return uid.replace(/-/g, "");
}

// ---------------------------------------------------------------------------
// Customer CSV loader
// ---------------------------------------------------------------------------

export function loadCustomerCsv(): CustomerCsvRow[] {
  const filePath = join(
    process.cwd(),
    "scripts",
    "customers-import-data.csv",
  );
  const content = readFileSync(filePath, "utf-8");
  const rawRows = parseCsv(content);

  return rawRows.map((row) => ({
    uid: normalizeCustomerUid(row["uid"] ?? ""),
    firstName: row["first_name"] ?? "",
    lastName: row["last_name"] ?? "",
    fullName: row["full_name"] ?? "",
    email: row["email"] ?? "",
    mobile: row["mobile"] ?? "",
    whatsapp: row["whatsapp"] ?? "",
    whatsappOpted: row["whatsapp_opted"]?.toLowerCase() === "true",
    mobileOpted: row["mobile_opted"]?.toLowerCase() === "true",
    emailOpted: row["email_opted"]?.toLowerCase() === "true",
    deliveryOpted: row["delivery_opted"]?.toLowerCase() === "true",
    source: row["source"] ?? "",
    labels: (row["labels"] ?? "")
      .split("|")
      .map((l) => l.trim())
      .filter(Boolean),
    metadata: row["metadata"]
      ? (JSON.parse(row["metadata"]) as Record<string, unknown>)
      : {},
  }));
}

// ---------------------------------------------------------------------------
// Transaction CSV loader
// ---------------------------------------------------------------------------

export function loadTransactionCsv(): TransactionCsvRow[] {
  const filePath = join(
    process.cwd(),
    "scripts",
    "customers-transaction-data.csv",
  );
  const content = readFileSync(filePath, "utf-8");
  const rawRows = parseCsv(content);

  return rawRows.map((row) => ({
    transactionId: row["transaction_id"] ?? "",
    customerUid: normalizeCustomerUid(row["customer_id"] ?? ""),
    accountNumber: row["account_number"] ?? "",
    transactionDate: row["transaction_date"] ?? "",
    description: row["description"] ?? "",
    reference: row["reference"] ?? "",
    transactionType: row["transaction_type"] ?? "",
    deposit: parseFloat(row["deposit"] ?? "0"),
    withdrawal: parseFloat(row["withdrawal"] ?? "0"),
    balance: parseFloat(row["balance"] ?? "0"),
    channel: row["channel"] ?? "",
  }));
}