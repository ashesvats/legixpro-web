import { z } from 'zod';

export const customerFilterGroupOperatorSchema = z.enum(['and', 'or']);
export const customerFilterBooleanFieldSchema = z.enum(['mobileOpted', 'emailOpted', 'whatsappOpted', 'deliveryOpted']);
export const customerFilterDateFieldSchema = z.enum(['createdAt', 'updatedAt']);
export const customerFilterLabelOperatorSchema = z.enum(['hasAnyOf', 'hasAllOf', 'hasNoneOf']);

export type CustomerFilterGroupOperator = z.infer<typeof customerFilterGroupOperatorSchema>;
export type CustomerFilterBooleanField = z.infer<typeof customerFilterBooleanFieldSchema>;
export type CustomerFilterDateField = z.infer<typeof customerFilterDateFieldSchema>;
export type CustomerFilterLabelOperator = z.infer<typeof customerFilterLabelOperatorSchema>;

export type CustomerFilterBooleanCondition = {
    type: 'boolean';
    field: CustomerFilterBooleanField;
    operator: 'is';
    value: boolean;
};

export type CustomerFilterLabelsCondition = {
    type: 'labels';
    operator: CustomerFilterLabelOperator;
    labelIds: string[];
};

export type CustomerFilterDateCondition =
    | {
          type: 'date';
          field: CustomerFilterDateField;
          operator: 'onOrAfter';
          value: string;
      }
    | {
          type: 'date';
          field: CustomerFilterDateField;
          operator: 'onOrBefore';
          value: string;
      }
    | {
          type: 'date';
          field: CustomerFilterDateField;
          operator: 'between';
          value: {
              from: string;
              to: string;
          };
      };

export type CustomerFilterNode =
    | CustomerFilterGroup
    | CustomerFilterBooleanCondition
    | CustomerFilterLabelsCondition
    | CustomerFilterDateCondition;

export type CustomerFilterGroup = {
    type: 'group';
    operator: CustomerFilterGroupOperator;
    conditions: CustomerFilterNode[];
};

export type CustomerFilterDefinition = {
    version: 1;
    root: CustomerFilterGroup;
};

const customerFilterBooleanConditionSchema: z.ZodType<CustomerFilterBooleanCondition> = z.object({
    type: z.literal('boolean'),
    field: customerFilterBooleanFieldSchema,
    operator: z.literal('is'),
    value: z.boolean(),
});

const customerFilterLabelsConditionSchema: z.ZodType<CustomerFilterLabelsCondition> = z.object({
    type: z.literal('labels'),
    operator: customerFilterLabelOperatorSchema,
    labelIds: z.array(z.string().cuid()).min(1).max(50),
});

const customerFilterDateConditionSchema: z.ZodType<CustomerFilterDateCondition> = z.union([
    z.object({
        type: z.literal('date'),
        field: customerFilterDateFieldSchema,
        operator: z.literal('onOrAfter'),
        value: z.string().trim().min(1),
    }),
    z.object({
        type: z.literal('date'),
        field: customerFilterDateFieldSchema,
        operator: z.literal('onOrBefore'),
        value: z.string().trim().min(1),
    }),
    z.object({
        type: z.literal('date'),
        field: customerFilterDateFieldSchema,
        operator: z.literal('between'),
        value: z.object({
            from: z.string().trim().min(1),
            to: z.string().trim().min(1),
        }),
    }),
]);

const customerFilterNodeSchema: z.ZodType<CustomerFilterNode> = z.lazy(() => z.union([
    customerFilterGroupSchema,
    customerFilterBooleanConditionSchema,
    customerFilterLabelsConditionSchema,
    customerFilterDateConditionSchema,
]));

export const customerFilterGroupSchema: z.ZodType<CustomerFilterGroup> = z.object({
    type: z.literal('group'),
    operator: customerFilterGroupOperatorSchema,
    conditions: z.array(customerFilterNodeSchema).min(1).max(25),
});

export const customerFilterDefinitionSchema: z.ZodType<CustomerFilterDefinition> = z.object({
    version: z.literal(1),
    root: customerFilterGroupSchema,
});

type LabelNameResolver = (labelId: string) => string | null | undefined;

function joinSummaryParts(parts: string[], operator: CustomerFilterGroupOperator): string {
    if (parts.length === 0) {
        return 'No conditions';
    }

    if (parts.length === 1) {
        return parts[0];
    }

    const glue = operator === 'and' ? ' and ' : ' or ';
    return `(${parts.join(glue)})`;
}

function formatDateField(field: CustomerFilterDateField): string {
    return field === 'createdAt' ? 'Created date' : 'Updated date';
}

function summarizeLabelIds(labelIds: string[], resolveLabelName?: LabelNameResolver): string {
    return labelIds
        .map((labelId) => resolveLabelName?.(labelId) ?? labelId)
        .join(', ');
}

export function summarizeCustomerFilterNode(
    node: CustomerFilterNode,
    resolveLabelName?: LabelNameResolver,
): string {
    if (node.type === 'group') {
        return joinSummaryParts(
            node.conditions.map((condition) => summarizeCustomerFilterNode(condition, resolveLabelName)),
            node.operator,
        );
    }

    if (node.type === 'boolean') {
        const fieldLabelMap: Record<CustomerFilterBooleanField, string> = {
            mobileOpted: 'Mobile opted in',
            emailOpted: 'Email opted in',
            whatsappOpted: 'WhatsApp opted in',
            deliveryOpted: 'Delivery opted in',
        };

        return `${fieldLabelMap[node.field]} is ${node.value ? 'true' : 'false'}`;
    }

    if (node.type === 'labels') {
        const labelSummary = summarizeLabelIds(node.labelIds, resolveLabelName);
        const prefix = node.operator === 'hasAnyOf'
            ? 'Has any label:'
            : node.operator === 'hasAllOf'
                ? 'Has all labels:'
                : 'Has none of labels:';

        return `${prefix} ${labelSummary}`;
    }

    if (node.operator === 'between') {
        return `${formatDateField(node.field)} between ${node.value.from} and ${node.value.to}`;
    }

    if (node.operator === 'onOrAfter') {
        return `${formatDateField(node.field)} on or after ${node.value}`;
    }

    return `${formatDateField(node.field)} on or before ${node.value}`;
}

export function summarizeCustomerFilterDefinition(
    definition: CustomerFilterDefinition,
    resolveLabelName?: LabelNameResolver,
): string {
    return summarizeCustomerFilterNode(definition.root, resolveLabelName);
}