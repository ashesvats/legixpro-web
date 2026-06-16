import { customerFields, transactionFields } from "@/config/template-fields";

export type TemplateVariableScope = "customer" | "transactions";

export type TemplateVariableEntry = {
    id: string;
    label: string;
    path: string;
    insertText: string;
    scope: TemplateVariableScope;
    type: string;
    detail?: string;
};

export type TemplateVariableSection = {
    id: TemplateVariableScope;
    label: string;
    description: string;
    emptyMessage: string;
    items: TemplateVariableEntry[];
};

function buildCustomerVariables(): TemplateVariableEntry[] {
    return customerFields.map((field) => ({
        id: `customer:${field.key}`,
        label: field.label,
        path: `customer.${field.key}`,
        insertText: `{{customer.${field.key}}}`,
        scope: "customer",
        type: field.type,
    }));
}

function buildTransactionVariables(): TemplateVariableEntry[] {
    return transactionFields.map((field) => ({
        id: `transactions:${field.key}`,
        label: field.label,
        path: `transactions.0.${field.key}`,
        insertText: `{{transactions.0.${field.key}}}`,
        scope: "transactions",
        type: field.type,
        detail: `Row scope: ${field.key}`,
    }));
}

export function buildTemplateVariableSections(): TemplateVariableSection[] {
    return [
        {
            id: "customer",
            label: "Customer",
            description: "Fields exposed from the Customer master record (see config/template-fields.ts).",
            emptyMessage: "Customer fields are configured in config/template-fields.ts.",
            items: buildCustomerVariables(),
        },
        {
            id: "transactions",
            label: "Transactions",
            description: "Fields exposed from each Transaction row (see config/template-fields.ts).",
            emptyMessage: "Transaction fields are configured in config/template-fields.ts.",
            items: buildTransactionVariables(),
        },
    ];
}
