import type { Prisma } from '@/lib/generated/prisma/client';
import {
    customerFilterDefinitionSchema,
    type CustomerFilterDateCondition,
    type CustomerFilterDefinition,
    type CustomerFilterGroup,
    type CustomerFilterNode,
} from '@/components/customers/customer-filters';

export function parseCustomerFilterDefinitionInput(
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

export function parseFilterDateValue(value: string, boundary: 'start' | 'end'): Date | null {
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

export function buildCustomerFilterWhere(definition: CustomerFilterDefinition): Prisma.CustomerWhereInput | undefined {
    return buildCustomerFilterGroupWhere(definition.root);
}

export function buildLegacyLabelWhere(labelIds: string[]): Prisma.CustomerWhereInput | undefined {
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

export function mergeCustomerWhere(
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

export function collectCustomerFilterLabelIds(node: CustomerFilterNode): string[] {
    if (node.type === 'group') {
        return [...new Set(node.conditions.flatMap((condition) => collectCustomerFilterLabelIds(condition)))];
    }

    if (node.type !== 'labels') {
        return [];
    }

    return node.labelIds;
}