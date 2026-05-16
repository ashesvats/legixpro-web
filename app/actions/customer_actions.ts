'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    customerFilterDefinitionSchema,
    summarizeCustomerFilterDefinition,
    type CustomerFilterDateCondition,
    type CustomerFilterDefinition,
    type CustomerFilterGroup,
    type CustomerFilterNode,
} from '@/components/customers/customer-filters';

export type ActionResponse<T = void> =
    | { success: true; data: T }
    | { success: false; error: string };

export type CustomerLabelOption = {
    id: string;
    name: string;
    description: string | null;
    customerCount: number;
};

export type CustomerListItem = {
    id: string;
    uid: string;
    firstName: string | null;
    lastName: string | null;
    fullName: string;
    mobile: string | null;
    whatsapp: string | null;
    email: string | null;
    whatsappOpted: boolean;
    mobileOpted: boolean;
    emailOpted: boolean;
    deliveryOpted: boolean;
    source: string | null;
    createdAt: Date;
    updatedAt: Date;
    labels: CustomerLabelOption[];
};

export type CustomerListResult = {
    items: CustomerListItem[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
    search: string;
    labelIds: string[];
    filterId: string | null;
    filterName: string | null;
    filterSummary: string | null;
};

export type CustomerFilterListItem = {
    id: string;
    name: string;
    description: string | null;
    definition: CustomerFilterDefinition;
    summary: string;
    createdAt: Date;
    updatedAt: Date;
    createdByName: string | null;
    updatedByName: string | null;
};

export type CustomerImportStats = {
    totalRows: number;
    insertedCount: number;
    updatedCount: number;
    invalidCount: number;
    createdLabelsCount: number;
    errors: string[];
};

const customerListSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(5).max(100).default(10),
    search: z.string().trim().max(200).optional(),
    labelIds: z.array(z.string().cuid()).max(25).default([]),
    filterId: z.string().cuid().optional(),
});

const createCustomerFilterSchema = z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(240).optional(),
    definition: z.unknown(),
});

const createLabelSchema = z.object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(240).optional(),
});

const updateCustomerLabelsSchema = z.object({
    customerId: z.string().cuid(),
    labelIds: z.array(z.string().cuid()).max(50),
});

const importCustomersSchema = z.object({
    rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
    defaultSource: z.string().trim().max(120).optional(),
});

type NormalizedImportedCustomerRow = {
    uid: string;
    firstName: string | null;
    lastName: string | null;
    fullName: string;
    mobile: string | null;
    whatsapp: string | null;
    email: string | null;
    whatsappOpted: boolean;
    mobileOpted: boolean;
    emailOpted: boolean;
    deliveryOpted: boolean;
    metadata: Record<string, unknown> | null;
    source: string | null;
    labels: string[];
};

type SqlIdRow = { id: string };

function buildFullName(
    firstName: string | null | undefined,
    lastName: string | null | undefined,
    fallback?: string | null,
): string {
    const computed = [firstName, lastName].filter(Boolean).join(' ').trim();
    if (computed) {
        return computed;
    }

    return fallback?.trim() ?? '';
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

function toBoolean(value: unknown, defaultValue = false): boolean {
    if (typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'number') {
        return value !== 0;
    }

    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) {
            return true;
        }

        if (['false', '0', 'no', 'n', 'off'].includes(normalized)) {
            return false;
        }
    }

    return defaultValue;
}

function splitFullName(fullName: string): { firstName: string | null; lastName: string | null } {
    const parts = fullName
        .split(/\s+/)
        .map((part) => part.trim())
        .filter(Boolean);

    if (parts.length === 0) {
        return { firstName: null, lastName: null };
    }

    if (parts.length === 1) {
        return { firstName: parts[0], lastName: null };
    }

    return {
        firstName: parts[0],
        lastName: parts.slice(1).join(' '),
    };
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

function parseLabels(value: unknown): string[] {
    if (Array.isArray(value)) {
        return [...new Set(value.map((entry) => String(entry).trim()).filter(Boolean))];
    }

    if (typeof value === 'string') {
        return [...new Set(value.split(/[|,;]+/).map((entry) => entry.trim()).filter(Boolean))];
    }

    return [];
}

function normalizeSearchMatch(search: string): string | null {
    const tokens = search
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .split(/\s+/)
        .map((token) => token.trim())
        .filter(Boolean);

    if (tokens.length === 0) {
        return null;
    }

    return tokens.map((token) => `${token}*`).join(' AND ');
}

function toDisplayUserName(user: { firstName: string | null; lastName: string | null; email: string } | null | undefined): string | null {
    if (!user) {
        return null;
    }

    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return fullName || user.email;
}

function parseCustomerFilterDefinitionInput(
    input: unknown,
): { ok: true; value: CustomerFilterDefinition } | { ok: false; error: string } {
    let normalizedInput = input;

    if (typeof input === 'string') {
        try {
            normalizedInput = JSON.parse(input) as unknown;
        } catch {
            return { ok: false, error: 'Filter definition must be valid JSON.' };
        }
    }

    const parsed = customerFilterDefinitionSchema.safeParse(normalizedInput);
    if (!parsed.success) {
        return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid customer filter definition.' };
    }

    const dateError = validateCustomerFilterDates(parsed.data.root);
    if (dateError) {
        return { ok: false, error: dateError };
    }

    return { ok: true, value: parsed.data };
}

function parseFilterDateValue(value: string, boundary: 'start' | 'end'): Date | null {
    const normalized = value.trim();
    if (!normalized) {
        return null;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
        return new Date(`${normalized}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`);
    }

    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return parsed;
}

function validateCustomerFilterDates(node: CustomerFilterNode): string | null {
    if (node.type === 'group') {
        for (const condition of node.conditions) {
            const error = validateCustomerFilterDates(condition);
            if (error) {
                return error;
            }
        }

        return null;
    }

    if (node.type !== 'date') {
        return null;
    }

    if (node.operator === 'between') {
        const from = parseFilterDateValue(node.value.from, 'start');
        const to = parseFilterDateValue(node.value.to, 'end');

        if (!from || !to) {
            return `Invalid date range for ${node.field}.`;
        }

        if (from > to) {
            return `${node.field} between range must have from <= to.`;
        }

        return null;
    }

    const parsed = parseFilterDateValue(node.value, node.operator === 'onOrAfter' ? 'start' : 'end');
    return parsed ? null : `Invalid date value for ${node.field}.`;
}

function buildDateConditionWhere(condition: CustomerFilterDateCondition): Prisma.CustomerWhereInput | undefined {
    if (condition.operator === 'between') {
        const from = parseFilterDateValue(condition.value.from, 'start');
        const to = parseFilterDateValue(condition.value.to, 'end');

        if (!from || !to) {
            return undefined;
        }

        return {
            [condition.field]: {
                gte: from,
                lte: to,
            },
        } satisfies Prisma.CustomerWhereInput;
    }

    const parsed = parseFilterDateValue(condition.value, condition.operator === 'onOrAfter' ? 'start' : 'end');
    if (!parsed) {
        return undefined;
    }

    return {
        [condition.field]: condition.operator === 'onOrAfter' ? { gte: parsed } : { lte: parsed },
    } satisfies Prisma.CustomerWhereInput;
}

function buildCustomerFilterNodeWhere(node: CustomerFilterNode): Prisma.CustomerWhereInput | undefined {
    if (node.type === 'group') {
        return buildCustomerFilterGroupWhere(node);
    }

    if (node.type === 'boolean') {
        return {
            [node.field]: node.value,
        } satisfies Prisma.CustomerWhereInput;
    }

    if (node.type === 'labels') {
        if (node.operator === 'hasAnyOf') {
            return {
                labels: {
                    some: {
                        labelId: {
                            in: node.labelIds,
                        },
                    },
                },
            } satisfies Prisma.CustomerWhereInput;
        }

        if (node.operator === 'hasNoneOf') {
            return {
                labels: {
                    none: {
                        labelId: {
                            in: node.labelIds,
                        },
                    },
                },
            } satisfies Prisma.CustomerWhereInput;
        }

        return {
            AND: node.labelIds.map((labelId) => ({
                labels: {
                    some: {
                        labelId,
                    },
                },
            })),
        } satisfies Prisma.CustomerWhereInput;
    }

    return buildDateConditionWhere(node);
}

function buildCustomerFilterGroupWhere(group: CustomerFilterGroup): Prisma.CustomerWhereInput | undefined {
    const conditions = group.conditions
        .map((condition) => buildCustomerFilterNodeWhere(condition))
        .filter((condition): condition is Prisma.CustomerWhereInput => Boolean(condition));

    if (conditions.length === 0) {
        return undefined;
    }

    if (conditions.length === 1) {
        return conditions[0];
    }

    return group.operator === 'and'
        ? { AND: conditions }
        : { OR: conditions };
}

function buildCustomerFilterWhere(definition: CustomerFilterDefinition): Prisma.CustomerWhereInput | undefined {
    return buildCustomerFilterGroupWhere(definition.root);
}

function buildLegacyLabelWhere(labelIds: string[]): Prisma.CustomerWhereInput | undefined {
    if (labelIds.length === 0) {
        return undefined;
    }

    return {
        labels: {
            some: {
                labelId: {
                    in: labelIds,
                },
            },
        },
    } satisfies Prisma.CustomerWhereInput;
}

function mergeCustomerWhere(
    ...clauses: Array<Prisma.CustomerWhereInput | undefined>
): Prisma.CustomerWhereInput | undefined {
    const filteredClauses = clauses.filter((clause): clause is Prisma.CustomerWhereInput => Boolean(clause));

    if (filteredClauses.length === 0) {
        return undefined;
    }

    if (filteredClauses.length === 1) {
        return filteredClauses[0];
    }

    return { AND: filteredClauses };
}

function mapCustomerListItem(
    customer: CustomerListItem & {
        labels: Array<{ label: { id: string; name: string; description: string | null } }>;
    },
): CustomerListItem {
    return {
        ...customer,
        labels: mapCustomerLabels(customer.labels),
    };
}

async function resolveSavedCustomerFilter(
    filterId: string | undefined,
): Promise<{ id: string; name: string; definition: CustomerFilterDefinition; summary: string } | null> {
    if (!filterId) {
        return null;
    }

    const filter = await prisma.customerFilter.findUnique({
        where: { id: filterId },
        select: {
            id: true,
            name: true,
            definition: true,
        },
    });

    if (!filter) {
        return null;
    }

    const parsedDefinition = parseCustomerFilterDefinitionInput(filter.definition);
    if (!parsedDefinition.ok) {
        return null;
    }

    const labelIds = collectFilterLabelIds(parsedDefinition.value.root);
    const labels = labelIds.length > 0
        ? await prisma.label.findMany({
              where: {
                  id: {
                      in: labelIds,
                  },
              },
              select: {
                  id: true,
                  name: true,
              },
          })
        : [];

    const labelNameById = new Map(labels.map((label) => [label.id, label.name]));

    return {
        id: filter.id,
        name: filter.name,
        definition: parsedDefinition.value,
        summary: summarizeCustomerFilterDefinition(parsedDefinition.value, (labelId) => labelNameById.get(labelId) ?? null),
    };
}

function collectFilterLabelIds(node: CustomerFilterNode): string[] {
    if (node.type === 'group') {
        return [...new Set(node.conditions.flatMap((condition) => collectFilterLabelIds(condition)))];
    }

    if (node.type !== 'labels') {
        return [];
    }

    return node.labelIds;
}

async function loadSearchMatchedCustomerIds(match: string): Promise<string[]> {
    const idRows = await prisma.$queryRawUnsafe<SqlIdRow[]>(`
        SELECT c."id" as id
        FROM "CustomerSearch"
        JOIN "Customer" c ON c."id" = "CustomerSearch"."customerId"
        WHERE "CustomerSearch" MATCH ?
        ORDER BY bm25("CustomerSearch"), c."updatedAt" DESC
    `, match);

    return idRows.map((row) => row.id);
}

function mapCustomerLabels(
    labels: Array<{ label: { id: string; name: string; description: string | null } }>,
): CustomerLabelOption[] {
    return labels
        .map(({ label }) => ({
            id: label.id,
            name: label.name,
            description: label.description,
            customerCount: 0,
        }))
        .sort((left, right) => left.name.localeCompare(right.name));
}

function normalizeImportedCustomerRow(
    raw: Record<string, unknown>,
    index: number,
    defaultSource?: string,
): { ok: true; value: NormalizedImportedCustomerRow } | { ok: false; error: string } {
    const uid = toOptionalString(getImportValue(raw, ['uid', 'customer_id', 'customerid', 'id']));
    if (!uid) {
        return { ok: false, error: `Row ${index} is missing a UID.` };
    }

    let firstName = toOptionalString(getImportValue(raw, ['first_name', 'firstname', 'first_name_value', 'first']));
    let lastName = toOptionalString(getImportValue(raw, ['last_name', 'lastname', 'last_name_value', 'last']));
    const fullNameInput = toOptionalString(getImportValue(raw, ['full_name', 'fullname', 'name', 'customer_name']));

    if ((!firstName || !lastName) && fullNameInput) {
        const split = splitFullName(fullNameInput);
        firstName ??= split.firstName;
        lastName ??= split.lastName;
    }

    const fullName = buildFullName(firstName, lastName, fullNameInput);
    if (!fullName) {
        return { ok: false, error: `Row ${index} is missing a name.` };
    }

    const metadataResult = parseMetadata(getImportValue(raw, ['metadata']));
    if (!metadataResult.ok) {
        return { ok: false, error: `Row ${index}: ${metadataResult.error}` };
    }

    return {
        ok: true,
        value: {
            uid,
            firstName,
            lastName,
            fullName,
            mobile: toOptionalString(getImportValue(raw, ['mobile', 'phone', 'phone_number', 'mobile_number'])),
            whatsapp: toOptionalString(getImportValue(raw, ['whatsapp', 'whatsapp_number', 'whatsapp_mobile'])),
            email: toOptionalString(getImportValue(raw, ['email', 'email_address'])),
            whatsappOpted: toBoolean(getImportValue(raw, ['whatsapp_opted', 'whatsapp_opt_in'])),
            mobileOpted: toBoolean(getImportValue(raw, ['mobile_opted', 'mobile_opt_in', 'sms_opted'])),
            emailOpted: toBoolean(getImportValue(raw, ['email_opted', 'email_opt_in'])),
            deliveryOpted: toBoolean(getImportValue(raw, ['delivery_opted', 'delivery_opt_in'])),
            metadata: metadataResult.value,
            source: toOptionalString(getImportValue(raw, ['source'])) ?? defaultSource?.trim() ?? null,
            labels: parseLabels(getImportValue(raw, ['labels', 'label', 'tags', 'tag'])),
        },
    };
}

export async function listCustomers(input: unknown): Promise<CustomerListResult> {
    await requireAccessPolicy(ACCESS_POLICIES.actions.customersRead);

    const parsed = customerListSchema.parse(input ?? {});
    const search = parsed.search?.trim() ?? '';
    const match = normalizeSearchMatch(search);
    const savedFilter = await resolveSavedCustomerFilter(parsed.filterId);
    const filterWhere = savedFilter ? buildCustomerFilterWhere(savedFilter.definition) : undefined;
    const legacyLabelWhere = buildLegacyLabelWhere(parsed.labelIds);
    const combinedWhere = mergeCustomerWhere(filterWhere, legacyLabelWhere);

    if (!match) {
        const totalCount = await prisma.customer.count({ where: combinedWhere });
        const totalPages = Math.max(1, Math.ceil(totalCount / parsed.pageSize));
        const page = Math.min(parsed.page, totalPages);

        const customers = await prisma.customer.findMany({
            where: combinedWhere,
            orderBy: [{ updatedAt: 'desc' }, { fullName: 'asc' }],
            skip: (page - 1) * parsed.pageSize,
            take: parsed.pageSize,
            include: {
                labels: {
                    include: {
                        label: true,
                    },
                },
            },
        });

        return {
            items: customers.map((customer) => mapCustomerListItem(customer)),
            totalCount,
            page,
            pageSize: parsed.pageSize,
            totalPages,
            search,
            labelIds: parsed.labelIds,
            filterId: savedFilter?.id ?? null,
            filterName: savedFilter?.name ?? null,
            filterSummary: savedFilter?.summary ?? null,
        };
    }

    const searchMatchedIds = await loadSearchMatchedCustomerIds(match);
    const totalCount = searchMatchedIds.length === 0
        ? 0
        : await prisma.customer.count({
              where: mergeCustomerWhere(combinedWhere, {
                  id: {
                      in: searchMatchedIds,
                  },
              }),
          });
    const totalPages = Math.max(1, Math.ceil(totalCount / parsed.pageSize));
    const page = Math.min(parsed.page, totalPages);

    if (searchMatchedIds.length === 0 || totalCount === 0) {
        return {
            items: [],
            totalCount,
            page,
            pageSize: parsed.pageSize,
            totalPages,
            search,
            labelIds: parsed.labelIds,
            filterId: savedFilter?.id ?? null,
            filterName: savedFilter?.name ?? null,
            filterSummary: savedFilter?.summary ?? null,
        };
    }

    const searchScopedWhere = mergeCustomerWhere(combinedWhere, {
        id: {
            in: searchMatchedIds,
        },
    });

    const customers = await prisma.customer.findMany({
        where: searchScopedWhere,
        include: {
            labels: {
                include: {
                    label: true,
                },
            },
        },
    });

    const searchOrder = new Map(searchMatchedIds.map((id, index) => [id, index]));
    const sortedCustomers = customers
        .map((customer) => mapCustomerListItem(customer))
        .sort((left, right) => (searchOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (searchOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER));
    const pagedCustomers = sortedCustomers.slice((page - 1) * parsed.pageSize, page * parsed.pageSize);

    return {
        items: pagedCustomers,
        totalCount,
        page,
        pageSize: parsed.pageSize,
        totalPages,
        search,
        labelIds: parsed.labelIds,
        filterId: savedFilter?.id ?? null,
        filterName: savedFilter?.name ?? null,
        filterSummary: savedFilter?.summary ?? null,
    };
}

export async function listCustomerFilters(): Promise<CustomerFilterListItem[]> {
    await requireAccessPolicy(ACCESS_POLICIES.actions.customersRead);

    const [filters, labels] = await Promise.all([
        prisma.customerFilter.findMany({
            orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
            select: {
                id: true,
                name: true,
                description: true,
                definition: true,
                createdAt: true,
                updatedAt: true,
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
        }),
        prisma.label.findMany({
            select: {
                id: true,
                name: true,
            },
        }),
    ]);

    const labelNameById = new Map(labels.map((label) => [label.id, label.name]));

    return filters.flatMap((filter) => {
        const definition = parseCustomerFilterDefinitionInput(filter.definition);
        if (!definition.ok) {
            return [];
        }

        return [{
            id: filter.id,
            name: filter.name,
            description: filter.description,
            definition: definition.value,
            summary: summarizeCustomerFilterDefinition(definition.value, (labelId) => labelNameById.get(labelId) ?? null),
            createdAt: filter.createdAt,
            updatedAt: filter.updatedAt,
            createdByName: toDisplayUserName(filter.createdByUser),
            updatedByName: toDisplayUserName(filter.updatedByUser),
        } satisfies CustomerFilterListItem];
    });
}

export async function createCustomerFilter(input: unknown): Promise<ActionResponse<{ id: string }>> {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.customersWrite);

    const parsed = createCustomerFilterSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }

    const definition = parseCustomerFilterDefinitionInput(parsed.data.definition);
    if (!definition.ok) {
        return { success: false, error: definition.error };
    }

    try {
        const filter = await prisma.customerFilter.create({
            data: {
                name: parsed.data.name.trim(),
                description: parsed.data.description?.trim() || null,
                definition: definition.value,
                createdByUserId: session.user.id,
                updatedByUserId: session.user.id,
            },
            select: {
                id: true,
            },
        });

        revalidatePath('/customers');
        return { success: true, data: filter };
    } catch {
        return { success: false, error: 'Failed to create customer filter.' };
    }
}

export async function listCustomerLabels(): Promise<CustomerLabelOption[]> {
    await requireAccessPolicy(ACCESS_POLICIES.actions.customersRead);

    const labels = await prisma.label.findMany({
        select: {
            id: true,
            name: true,
            description: true,
            _count: {
                select: {
                    customers: true,
                },
            },
        },
        orderBy: {
            name: 'asc',
        },
    });

    return labels.map((label) => ({
        id: label.id,
        name: label.name,
        description: label.description,
        customerCount: label._count.customers,
    }));
}

export async function createLabel(input: unknown): Promise<ActionResponse<{ id: string }>> {
    await requireAccessPolicy(ACCESS_POLICIES.actions.customersWrite);

    const parsed = createLabelSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }

    const name = parsed.data.name.trim();

    try {
        const existing = await prisma.label.findFirst({ where: { name } });
        if (existing) {
            return { success: false, error: 'A label with that name already exists.' };
        }

        const label = await prisma.label.create({
            data: {
                name,
                description: parsed.data.description?.trim() || null,
            },
            select: {
                id: true,
            },
        });

        revalidatePath('/customers');
        return { success: true, data: label };
    } catch {
        return { success: false, error: 'Failed to create label.' };
    }
}

export async function updateCustomerLabels(input: unknown): Promise<ActionResponse> {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.customersWrite);

    const parsed = updateCustomerLabelsSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, error: 'Invalid input.' };
    }

    try {
        await prisma.$transaction(async (tx) => {
            await tx.customer.update({
                where: { id: parsed.data.customerId },
                data: { updatedByUserId: session.user.id },
                select: { id: true },
            });

            await tx.customerLabel.deleteMany({ where: { customerId: parsed.data.customerId } });

            if (parsed.data.labelIds.length > 0) {
                await tx.customerLabel.createMany({
                    data: parsed.data.labelIds.map((labelId) => ({
                        customerId: parsed.data.customerId,
                        labelId,
                    })),
                });
            }
        });

        revalidatePath('/customers');
        return { success: true, data: undefined };
    } catch {
        return { success: false, error: 'Failed to update customer labels.' };
    }
}

export async function importCustomersCsv(input: unknown): Promise<ActionResponse<CustomerImportStats>> {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.customersImport);

    const parsed = importCustomersSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid import payload.' };
    }

    const errors: string[] = [];
    const normalizedRows: NormalizedImportedCustomerRow[] = [];

    parsed.data.rows.forEach((row, index) => {
        const normalized = normalizeImportedCustomerRow(row, index + 1, parsed.data.defaultSource);
        if (!normalized.ok) {
            errors.push(normalized.error);
            return;
        }

        normalizedRows.push(normalized.value);
    });

    if (normalizedRows.length === 0) {
        return { success: false, error: errors[0] ?? 'No valid customer rows found.' };
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const allLabels = await tx.label.findMany({
                select: {
                    id: true,
                    name: true,
                },
            });

            const labelIdByKey = new Map(allLabels.map((label) => [label.name.toLowerCase(), label.id]));
            let createdLabelsCount = 0;

            for (const labelName of [...new Set(normalizedRows.flatMap((row) => row.labels))]) {
                const key = labelName.toLowerCase();
                if (labelIdByKey.has(key)) {
                    continue;
                }

                const label = await tx.label.create({
                    data: { name: labelName },
                    select: { id: true },
                });
                labelIdByKey.set(key, label.id);
                createdLabelsCount += 1;
            }

            const existingCustomers = await tx.customer.findMany({
                where: {
                    uid: {
                        in: [...new Set(normalizedRows.map((row) => row.uid))],
                    },
                },
                select: {
                    id: true,
                    uid: true,
                },
            });

            const customerByUid = new Map(existingCustomers.map((customer) => [customer.uid, customer.id]));
            let insertedCount = 0;
            let updatedCount = 0;

            for (const row of normalizedRows) {
                const labelIds = row.labels
                    .map((labelName) => labelIdByKey.get(labelName.toLowerCase()))
                    .filter((value): value is string => Boolean(value));

                const customerId = customerByUid.get(row.uid);
                if (customerId) {
                    await tx.customer.update({
                        where: { id: customerId },
                        data: {
                            firstName: row.firstName,
                            lastName: row.lastName,
                            fullName: row.fullName,
                            mobile: row.mobile,
                            whatsapp: row.whatsapp,
                            email: row.email,
                            whatsappOpted: row.whatsappOpted,
                            mobileOpted: row.mobileOpted,
                            emailOpted: row.emailOpted,
                            deliveryOpted: row.deliveryOpted,
                            metadata: row.metadata,
                            source: row.source,
                            updatedByUserId: session.user.id,
                        },
                    });
                    updatedCount += 1;

                    await tx.customerLabel.deleteMany({ where: { customerId } });
                    if (labelIds.length > 0) {
                        await tx.customerLabel.createMany({
                            data: labelIds.map((labelId) => ({ customerId, labelId })),
                        });
                    }

                    continue;
                }

                const createdCustomer = await tx.customer.create({
                    data: {
                        uid: row.uid,
                        firstName: row.firstName,
                        lastName: row.lastName,
                        fullName: row.fullName,
                        mobile: row.mobile,
                        whatsapp: row.whatsapp,
                        email: row.email,
                        whatsappOpted: row.whatsappOpted,
                        mobileOpted: row.mobileOpted,
                        emailOpted: row.emailOpted,
                        deliveryOpted: row.deliveryOpted,
                        metadata: row.metadata,
                        source: row.source,
                        createdByUserId: session.user.id,
                        updatedByUserId: session.user.id,
                    },
                    select: {
                        id: true,
                    },
                });

                customerByUid.set(row.uid, createdCustomer.id);
                insertedCount += 1;

                if (labelIds.length > 0) {
                    await tx.customerLabel.createMany({
                        data: labelIds.map((labelId) => ({
                            customerId: createdCustomer.id,
                            labelId,
                        })),
                    });
                }
            }

            return {
                totalRows: parsed.data.rows.length,
                insertedCount,
                updatedCount,
                invalidCount: parsed.data.rows.length - normalizedRows.length,
                createdLabelsCount,
                errors,
            } satisfies CustomerImportStats;
        });

        revalidatePath('/customers');
        return { success: true, data: result };
    } catch {
        return { success: false, error: 'Failed to import customers.' };
    }
}