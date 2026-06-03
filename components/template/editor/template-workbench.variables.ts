import { customerFields, transactionFields } from "@/config/template-fields";
import type { DslAst, DslNode } from "./dsl/types";

export type TemplateVariableScope = "template" | "customer" | "transactions";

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

function getStringAttr(node: DslNode, name: string) {
    const value = node.attrs[name];
    return typeof value === "string" ? value : undefined;
}

function lastSegment(value: string) {
    const segments = value.split(".").filter(Boolean);
    return segments[segments.length - 1] ?? value;
}

function visitTemplateVariables(node: DslNode, insideGlobals: boolean, entries: TemplateVariableEntry[], seen: Set<string>) {
    const nextInsideGlobals = insideGlobals || node.type === "Globals";

    if (node.type === "Var" && nextInsideGlobals) {
        const name = getStringAttr(node, "name");
        if (name && !seen.has(name)) {
            seen.add(name);
            entries.push({
                id: `template:${name}`,
                label: lastSegment(name),
                path: name,
                insertText: `{{${name}}}`,
                scope: "template",
                type: getStringAttr(node, "type") ?? "value",
                detail: getStringAttr(node, "default"),
            });
        }
    }

    for (const child of node.children) {
        if ("children" in child) {
            visitTemplateVariables(child, nextInsideGlobals, entries, seen);
        }
    }
}

function buildTemplateVariables(ast: DslAst) {
    const entries: TemplateVariableEntry[] = [];
    visitTemplateVariables(ast, false, entries, new Set<string>());
    return entries;
}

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

export function buildTemplateVariableSections(ast: DslAst): TemplateVariableSection[] {
    return [
        {
            id: "template",
            label: "Template",
            description: "Variables declared inside <Globals> using <Var />.",
            emptyMessage: "Add <Var name=\"...\" type=\"...\" /> entries inside <Globals> to create template-level variables.",
            items: buildTemplateVariables(ast),
        },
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
