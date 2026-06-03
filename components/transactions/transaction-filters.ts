import { z } from 'zod';
import { parseFilterDateValue } from '@/lib/customers/customer-filter-query';

export const transactionFilterDateOperatorSchema = z.enum(['onOrAfter', 'onOrBefore', 'between']);

export type TransactionFilterDateOperator = z.infer<typeof transactionFilterDateOperatorSchema>;

export type TransactionFilterDateCondition =
    | {
          field: 'transactionDate';
          operator: 'onOrAfter';
          value: string;
      }
    | {
          field: 'transactionDate';
          operator: 'onOrBefore';
          value: string;
      }
    | {
          field: 'transactionDate';
          operator: 'between';
          value: {
              from: string;
              to: string;
          };
      };

export type TransactionFilterDefinition = {
    version: 1;
    transactionDate: TransactionFilterDateCondition;
};

const transactionFilterDateConditionSchema: z.ZodType<TransactionFilterDateCondition> = z.union([
    z.object({
        field: z.literal('transactionDate'),
        operator: z.literal('onOrAfter'),
        value: z.string().trim().min(1),
    }),
    z.object({
        field: z.literal('transactionDate'),
        operator: z.literal('onOrBefore'),
        value: z.string().trim().min(1),
    }),
    z.object({
        field: z.literal('transactionDate'),
        operator: z.literal('between'),
        value: z.object({
            from: z.string().trim().min(1),
            to: z.string().trim().min(1),
        }),
    }),
]);

export const transactionFilterDefinitionSchema: z.ZodType<TransactionFilterDefinition> = z.object({
    version: z.literal(1),
    transactionDate: transactionFilterDateConditionSchema,
});

export function validateTransactionFilterDefinitionDates(definition: TransactionFilterDefinition): string | null {
    const condition = definition.transactionDate;

    if (condition.operator === 'between') {
        const from = parseFilterDateValue(condition.value.from, 'start');
        const to = parseFilterDateValue(condition.value.to, 'end');

        if (!from || !to) {
            return 'Invalid transaction date range.';
        }

        if (from > to) {
            return 'Transaction date range must have from <= to.';
        }

        return null;
    }

    const parsed = parseFilterDateValue(condition.value, condition.operator === 'onOrAfter' ? 'start' : 'end');
    return parsed ? null : 'Invalid transaction date value.';
}

function formatDateLabel(value: string): string {
    const parsed = parseFilterDateValue(value, 'start');
    if (!parsed) {
        return value;
    }

    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(parsed);
}

export function summarizeTransactionFilterDefinition(definition: TransactionFilterDefinition): string {
    const condition = definition.transactionDate;

    if (condition.operator === 'between') {
        return `Transaction date between ${formatDateLabel(condition.value.from)} and ${formatDateLabel(condition.value.to)}`;
    }

    if (condition.operator === 'onOrAfter') {
        return `Transaction date on or after ${formatDateLabel(condition.value)}`;
    }

    return `Transaction date on or before ${formatDateLabel(condition.value)}`;
}

export function createDefaultTransactionFilterDefinition(): TransactionFilterDefinition {
    return {
        version: 1,
        transactionDate: {
            field: 'transactionDate',
            operator: 'between',
            value: {
                from: '2026-01-01',
                to: '2026-01-31',
            },
        },
    };
}