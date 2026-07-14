'use server';

import { revalidatePath } from 'next/cache';
import { z } from "zod";
import { ForbiddenError, requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";
import { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildCustomerFilterWhere,
  collectCustomerFilterLabelIds,
  parseCustomerFilterDefinitionInput,
  parseFilterDateValue,
} from '@/lib/customers/customer-filter-query';
import {
  summarizeCustomerFilterDefinition,
  type CustomerFilterDefinition,
} from '@/components/customers/customer-filters';
import {
  summarizeTransactionFilterDefinition,
  transactionFilterDefinitionSchema,
  validateTransactionFilterDefinitionDates,
  type TransactionFilterDateCondition,
  type TransactionFilterDefinition,
} from '@/components/transactions/transaction-filters';

export type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type TransactionListItem = {
  id: string;
  customerUid: string;
  transactionDate: Date;
  description: string;
  referenceNumber: string | null;
};

export type TransactionListSummary = {
  totalTransactions: number;
  customerCount: number;
};

export type SelectedTransactionFilter = {
  id: string;
  name: string;
  summary: string;
  customerFilterName: string;
  customerFilterSummary: string;
};

export type TransactionListResult = {
  items: TransactionListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  search: string;
  transactionFilterId: string | null;
  selectedFilter: SelectedTransactionFilter | null;
  summary: TransactionListSummary;
};

export type TransactionFilterListItem = {
  id: string;
  name: string;
  description: string | null;
  customerFilterId: string;
  customerFilterName: string;
  customerFilterSummary: string;
  customerCount: number;
  definition: TransactionFilterDefinition;
  summary: string;
  transactionCount: number;
  createdAt: Date;
  updatedAt: Date;
  createdByName: string | null;
  updatedByName: string | null;
};

export type TransactionImportStats = {
  totalRows: number;
  insertedCount: number;
  invalidCount: number;
  errors: string[];
};

const transactionListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(10),
  search: z.string().trim().max(200).optional(),
  transactionFilterId: z.string().cuid().optional(),
});

const createTransactionFilterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
  customerFilterId: z.string().cuid(),
  definition: z.unknown(),
});

const updateTransactionFilterSchema = z.object({
  filterId: z.string().cuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240).optional(),
  customerFilterId: z.string().cuid(),
  definition: z.unknown(),
});

const transferSchema = z.object({
  fromAccountId: z.string().trim().min(1),
  toAccountId: z.string().trim().min(1),
  amount: z.coerce.number().positive(),
  note: z.string().trim().max(255).optional(),
});

const importTransactionsSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
});

type NormalizedImportedTransactionRow = {
  customerUid: string;
  transactionDate: Date;
  description: string;
  referenceNumber: string;
  metadata: Record<string, unknown> | null;
};

export type TransferMoneyResponse =
  | { success: true }
  | { success: false; error: string };

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string } | null | undefined): string | null {
  if (!user) {
    return null;
  }

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return fullName || user.email;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getImportValue(raw: Record<string, unknown>, aliases: string[]): unknown {
  const normalized = new Map<string, unknown>();
  for (const [key, value] of Object.entries(raw)) {
    normalized.set(normalizeHeader(key), value);
  }

  for (const alias of aliases) {
    const value = normalized.get(alias);
    if (value !== undefined) {
      return value;
    }
  }

  return undefined;
}

function toOptionalString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized ? normalized : null;
}

function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseMetadata(value: unknown): { ok: true; value: Record<string, unknown> | null } | { ok: false; error: string } {
  if (value === null || value === undefined || value === '') {
    return { ok: true, value: null };
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
        return { ok: false, error: 'Metadata must be a JSON object.' };
      }

      return { ok: true, value: parsed as Record<string, unknown> };
    } catch {
      return { ok: false, error: 'Metadata must be valid JSON.' };
    }
  }

  if (!Array.isArray(value) && typeof value === 'object') {
    return { ok: true, value: value as Record<string, unknown> };
  }

  return { ok: false, error: 'Metadata must be a JSON object.' };
}

function normalizeImportedTransactionRow(
  raw: Record<string, unknown>,
  index: number,
): { ok: true; value: NormalizedImportedTransactionRow } | { ok: false; error: string } {
  const customerUid = toOptionalString(getImportValue(raw, ['customer_uid', 'customer_id', 'customerid', 'customer', 'uid']));
  if (!customerUid) {
    return { ok: false, error: `Row ${index} is missing a customer UID.` };
  }

  const transactionDate = parseDateValue(getImportValue(raw, ['transaction_date', 'transactiondate', 'date', 'posted_on', 'txn_date']));
  if (!transactionDate) {
    return { ok: false, error: `Row ${index} is missing a valid transaction date.` };
  }

  const description = toOptionalString(getImportValue(raw, ['description', 'narration', 'details']))?.trim();
  if (!description) {
    return { ok: false, error: `Row ${index} is missing a description.` };
  }

  const referenceNumber = toOptionalString(getImportValue(raw, ['reference', 'reference_number', 'utr', 'bank_reference', 'ref']))?.trim();
  if (!referenceNumber) {
    return { ok: false, error: `Row ${index} is missing a reference number.` };
  }

  const metadataResult = parseMetadata(getImportValue(raw, ['metadata']));
  if (!metadataResult.ok) {
    return { ok: false, error: `Row ${index}: ${metadataResult.error}` };
  }

  const recognizedKeys = new Set([
    'customer_uid',
    'customer_id',
    'customerid',
    'customer',
    'uid',
    'transaction_date',
    'transactiondate',
    'date',
    'posted_on',
    'txn_date',
    'description',
    'narration',
    'details',
    'reference',
    'reference_number',
    'utr',
    'bank_reference',
    'ref',
    'metadata',
  ]);

  const extraMetadata = Object.entries(raw).reduce<Record<string, unknown>>((accumulator, [key, value]) => {
    if (!recognizedKeys.has(normalizeHeader(key))) {
      accumulator[key] = value;
    }

    return accumulator;
  }, {});

  return {
    ok: true,
    value: {
      customerUid,
      transactionDate,
      description,
      referenceNumber,
      metadata: metadataResult.value || Object.keys(extraMetadata).length > 0 ? { ...metadataResult.value, ...extraMetadata } : null,
    },
  };
}

function parseTransactionFilterDefinitionInput(
  input: unknown,
): { ok: true; value: TransactionFilterDefinition } | { ok: false; error: string } {
  let normalizedInput = input;

  if (typeof input === 'string') {
    try {
      normalizedInput = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, error: 'Transaction filter definition must be valid JSON.' };
    }
  }

  const parsed = transactionFilterDefinitionSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid transaction filter definition.' };
  }

  const dateError = validateTransactionFilterDefinitionDates(parsed.data);
  if (dateError) {
    return { ok: false, error: dateError };
  }

  return { ok: true, value: parsed.data };
}

function buildTransactionDateWhere(condition: TransactionFilterDateCondition): Prisma.TransactionWhereInput | undefined {
  if (condition.operator === 'between') {
    const from = parseFilterDateValue(condition.value.from, 'start');
    const to = parseFilterDateValue(condition.value.to, 'end');

    if (!from || !to) {
      return undefined;
    }

    return {
      transactionDate: {
        gte: from,
        lte: to,
      },
    } satisfies Prisma.TransactionWhereInput;
  }

  const parsed = parseFilterDateValue(condition.value, condition.operator === 'onOrAfter' ? 'start' : 'end');
  if (!parsed) {
    return undefined;
  }

  return {
    transactionDate: condition.operator === 'onOrAfter' ? { gte: parsed } : { lte: parsed },
  } satisfies Prisma.TransactionWhereInput;
}

function buildTransactionFilterWhere(
  customerFilterDefinition: CustomerFilterDefinition,
  transactionFilterDefinition: TransactionFilterDefinition,
): Prisma.TransactionWhereInput | undefined {
  const customerWhere = buildCustomerFilterWhere(customerFilterDefinition);
  const transactionDateWhere = buildTransactionDateWhere(transactionFilterDefinition.transactionDate);
  const customerRelationWhere = customerWhere
    ? ({ customer: { is: customerWhere } } satisfies Prisma.TransactionWhereInput)
    : undefined;

  return mergeTransactionWhere(customerRelationWhere, transactionDateWhere);
}

function mergeTransactionWhere(
  ...clauses: Array<Prisma.TransactionWhereInput | undefined>
): Prisma.TransactionWhereInput {
  const filteredClauses = clauses.filter((clause): clause is Prisma.TransactionWhereInput => Boolean(clause));

  if (filteredClauses.length === 0) {
    return {};
  }

  if (filteredClauses.length === 1) {
    return filteredClauses[0];
  }

  return { AND: filteredClauses };
}

async function loadLabelNameById(definitions: CustomerFilterDefinition[]): Promise<Map<string, string>> {
  const labelIds = [...new Set(definitions.flatMap((definition) => collectCustomerFilterLabelIds(definition.root)))];

  if (labelIds.length === 0) {
    return new Map();
  }

  const labels = await prisma.label.findMany({
    where: {
      id: {
        in: labelIds,
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  return new Map(labels.map((label) => [label.id, label.name]));
}

async function resolveSavedTransactionFilter(filterId: string | undefined): Promise<{
  id: string;
  name: string;
  customerFilterName: string;
  customerFilterDefinition: CustomerFilterDefinition;
  transactionFilterDefinition: TransactionFilterDefinition;
  customerFilterSummary: string;
  transactionFilterSummary: string;
} | null> {
  if (!filterId) {
    return null;
  }

  const filter = await prisma.transactionFilter.findUnique({
    where: {
      id: filterId,
    },
    select: {
      id: true,
      name: true,
      definition: true,
      customerFilter: {
        select: {
          name: true,
          definition: true,
        },
      },
    },
  });

  if (!filter) {
    return null;
  }

  const transactionDefinition = parseTransactionFilterDefinitionInput(filter.definition);
  const customerDefinition = parseCustomerFilterDefinitionInput(filter.customerFilter.definition);

  if (!transactionDefinition.ok || !customerDefinition.ok) {
    return null;
  }

  const labelNameById = await loadLabelNameById([customerDefinition.value]);

  return {
    id: filter.id,
    name: filter.name,
    customerFilterName: filter.customerFilter.name,
    customerFilterDefinition: customerDefinition.value,
    transactionFilterDefinition: transactionDefinition.value,
    customerFilterSummary: summarizeCustomerFilterDefinition(customerDefinition.value, (labelId) => labelNameById.get(labelId) ?? null),
    transactionFilterSummary: summarizeTransactionFilterDefinition(transactionDefinition.value),
  };
}

function buildTransactionWhere(search: string): Prisma.TransactionWhereInput {
  const normalizedSearch = search.trim();

  if (!normalizedSearch) {
    return {};
  }

  return {
    OR: [
      { customerUid: { contains: normalizedSearch } },
      { description: { contains: normalizedSearch } },
      { referenceNumber: { contains: normalizedSearch } },
      {
        customer: {
          is: {
            fullName: { contains: normalizedSearch },
          },
        },
      },
    ],
  };
}

export async function listTransactions(input: unknown): Promise<TransactionListResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.transactionsRead);

  const parsed = transactionListSchema.parse(input ?? {});
  const search = parsed.search?.trim() ?? '';
  const savedFilter = await resolveSavedTransactionFilter(parsed.transactionFilterId);
  const searchWhere = buildTransactionWhere(search);
  const savedFilterWhere = savedFilter
    ? buildTransactionFilterWhere(savedFilter.customerFilterDefinition, savedFilter.transactionFilterDefinition)
    : undefined;
  const where = mergeTransactionWhere(searchWhere, savedFilterWhere);

  const [totalCount, groupedCustomers] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({
      by: ['customerUid'],
      where,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / parsed.pageSize));
  const page = Math.min(parsed.page, totalPages);

  const items = await prisma.transaction.findMany({
    where,
    orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
    skip: (page - 1) * parsed.pageSize,
    take: parsed.pageSize,
  });

  return {
    items: items.map((item) => ({
      id: item.id,
      customerUid: item.customerUid,
      transactionDate: item.transactionDate,
      description: item.description,
      referenceNumber: item.referenceNumber,
    })),
    totalCount,
    page,
    pageSize: parsed.pageSize,
    totalPages,
    search,
    transactionFilterId: savedFilter?.id ?? null,
    selectedFilter: savedFilter
      ? {
          id: savedFilter.id,
          name: savedFilter.name,
          summary: savedFilter.transactionFilterSummary,
          customerFilterName: savedFilter.customerFilterName,
          customerFilterSummary: savedFilter.customerFilterSummary,
        }
      : null,
    summary: {
      totalTransactions: totalCount,
      customerCount: groupedCustomers.length,
    },
  };
}

export async function listTransactionFilters(): Promise<TransactionFilterListItem[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.transactionsRead);

  const filters = await prisma.transactionFilter.findMany({
    orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      description: true,
      customerFilterId: true,
      definition: true,
      createdAt: true,
      updatedAt: true,
      customerFilter: {
        select: {
          name: true,
          definition: true,
        },
      },
      createdByUser: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      updatedByUser: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
  });

  const parsedFilters = filters.flatMap((filter) => {
    const transactionDefinition = parseTransactionFilterDefinitionInput(filter.definition);
    const customerDefinition = parseCustomerFilterDefinitionInput(filter.customerFilter.definition);

    if (!transactionDefinition.ok || !customerDefinition.ok) {
      return [];
    }

    return [{
      filter,
      transactionDefinition: transactionDefinition.value,
      customerDefinition: customerDefinition.value,
    }];
  });

  const labelNameById = await loadLabelNameById(parsedFilters.map((entry) => entry.customerDefinition));

  return Promise.all(parsedFilters.map(async ({ filter, transactionDefinition, customerDefinition }) => {
    const customerWhere = buildCustomerFilterWhere(customerDefinition);
    const transactionWhere = buildTransactionFilterWhere(customerDefinition, transactionDefinition);
    const [customerCount, transactionCount] = await Promise.all([
      prisma.customer.count({ where: customerWhere }),
      prisma.transaction.count({ where: transactionWhere }),
    ]);

    return {
      id: filter.id,
      name: filter.name,
      description: filter.description,
      customerFilterId: filter.customerFilterId,
      customerFilterName: filter.customerFilter.name,
      customerFilterSummary: summarizeCustomerFilterDefinition(customerDefinition, (labelId) => labelNameById.get(labelId) ?? null),
      customerCount,
      definition: transactionDefinition,
      summary: summarizeTransactionFilterDefinition(transactionDefinition),
      transactionCount,
      createdAt: filter.createdAt,
      updatedAt: filter.updatedAt,
      createdByName: toDisplayUserName(filter.createdByUser),
      updatedByName: toDisplayUserName(filter.updatedByUser),
    } satisfies TransactionFilterListItem;
  }));
}

export async function createTransactionFilter(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.transactionsWrite);

  const parsed = createTransactionFilterSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  const definition = parseTransactionFilterDefinitionInput(parsed.data.definition);
  if (!definition.ok) {
    return { success: false, error: definition.error };
  }

  try {
    const customerFilter = await prisma.customerFilter.findUnique({
      where: {
        id: parsed.data.customerFilterId,
      },
      select: {
        id: true,
      },
    });

    if (!customerFilter) {
      return { success: false, error: 'Customer filter not found.' };
    }

    const filter = await prisma.transactionFilter.create({
      data: {
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        customerFilterId: parsed.data.customerFilterId,
        definition: definition.value,
        createdByUserId: session.user.id,
        updatedByUserId: session.user.id,
      },
      select: {
        id: true,
      },
    });

    revalidatePath('/transactions');
    revalidatePath('/transactions/filters');
    return { success: true, data: filter };
  } catch {
    return { success: false, error: 'Failed to create transaction filter.' };
  }
}

export async function updateTransactionFilter(input: unknown): Promise<ActionResponse<{ id: string }>> {
  const session = await requireAccessPolicy(ACCESS_POLICIES.actions.transactionsWrite);

  const parsed = updateTransactionFilterSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  const definition = parseTransactionFilterDefinitionInput(parsed.data.definition);
  if (!definition.ok) {
    return { success: false, error: definition.error };
  }

  try {
    const [existingFilter, customerFilter] = await Promise.all([
      prisma.transactionFilter.findUnique({
        where: {
          id: parsed.data.filterId,
        },
        select: {
          id: true,
        },
      }),
      prisma.customerFilter.findUnique({
        where: {
          id: parsed.data.customerFilterId,
        },
        select: {
          id: true,
        },
      }),
    ]);

    if (!existingFilter) {
      return { success: false, error: 'Transaction filter not found.' };
    }

    if (!customerFilter) {
      return { success: false, error: 'Customer filter not found.' };
    }

    const filter = await prisma.transactionFilter.update({
      where: {
        id: parsed.data.filterId,
      },
      data: {
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        customerFilterId: parsed.data.customerFilterId,
        definition: definition.value,
        updatedByUserId: session.user.id,
      },
      select: {
        id: true,
      },
    });

    revalidatePath('/transactions');
    revalidatePath('/transactions/filters');
    return { success: true, data: filter };
  } catch {
    return { success: false, error: 'Failed to update transaction filter.' };
  }
}

export async function importTransactionsCsv(input: unknown): Promise<ActionResponse<TransactionImportStats>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.transactionsWrite);

  const parsed = importTransactionsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid import payload.' };
  }

  const errors: string[] = [];
  const normalizedRows: NormalizedImportedTransactionRow[] = [];

  parsed.data.rows.forEach((row, index) => {
    const normalized = normalizeImportedTransactionRow(row, index + 1);
    if (!normalized.ok) {
      errors.push(normalized.error);
      return;
    }

    normalizedRows.push(normalized.value);
  });

  if (normalizedRows.length === 0) {
    return { success: false, error: errors[0] ?? 'No valid transaction rows found.' };
  }

  try {
    const customerUids = [...new Set(normalizedRows.map((row) => row.customerUid))];
    const existingCustomers = await prisma.customer.findMany({
      where: {
        uid: {
          in: customerUids,
        },
      },
      select: {
        uid: true,
      },
    });

    const existingCustomerUids = new Set(existingCustomers.map((customer) => customer.uid));
    const validRows: NormalizedImportedTransactionRow[] = [];

    normalizedRows.forEach((row, index) => {
      if (!existingCustomerUids.has(row.customerUid)) {
        errors.push(`Row ${index + 1} references unknown customer UID ${row.customerUid}.`);
        return;
      }

      validRows.push(row);
    });

    if (validRows.length === 0) {
      return { success: false, error: errors[0] ?? 'No valid transaction rows found.' };
    }

    await prisma.$transaction(async (tx) => {
      for (const row of validRows) {
        await tx.transaction.create({
          data: {
            customerUid: row.customerUid,
            transactionDate: row.transactionDate,
            description: row.description,
            referenceNumber: row.referenceNumber,
            metadata: row.metadata === null ? Prisma.JsonNull : row.metadata as Prisma.InputJsonValue,
          },
        });
      }
    });

    revalidatePath('/transactions');
    return {
      success: true,
      data: {
        totalRows: parsed.data.rows.length,
        insertedCount: validRows.length,
        invalidCount: parsed.data.rows.length - validRows.length,
        errors,
      },
    };
  } catch {
    return { success: false, error: 'Failed to import transactions.' };
  }
}

export async function transferMoney(formData: FormData): Promise<TransferMoneyResponse> {
  const parsed = transferSchema.safeParse({
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
    amount: formData.get("amount"),
    note: formData.get("note"),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid transfer request" };
  }

  try {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.transferMoney);

    console.info("Transfer initiated by user", {
      userId: session.user.id,
      email: session.user.email,
    });

    return { success: true };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "Forbidden" };
    }

    throw error;
  }
}
