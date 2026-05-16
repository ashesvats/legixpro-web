import { extractDataSourceConfiguration, extractMaterializedDataSourcePreview } from "@/components/data-source-configuration";
import type { DslAst, DslNode } from "./dsl/types";

export type TemplateVariableScope = "template" | "master" | "transactions";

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

function parseDataSourceRoot(dataSource: string) {
    try {
        const parsed = JSON.parse(dataSource) as unknown;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
    } catch {
        return {};
    }
}

function lastSegment(value: string) {
    const segments = value.split(".").filter(Boolean);
    return segments[segments.length - 1] ?? value;
}

function resolveMasterRoot(parsed: Record<string, unknown>) {
    if (parsed.customer && typeof parsed.customer === "object" && !Array.isArray(parsed.customer)) {
        return "customer";
    }

    if (parsed.master && typeof parsed.master === "object" && !Array.isArray(parsed.master)) {
        return "master";
    }

    if (parsed.globals && typeof parsed.globals === "object" && !Array.isArray(parsed.globals)) {
        return "globals";
    }

    return "customer";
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

function buildMasterVariables(dataSource: string) {
    const parsed = parseDataSourceRoot(dataSource);
    const config = extractDataSourceConfiguration(dataSource);
    const materializedPreview = extractMaterializedDataSourcePreview(dataSource);
    const masterRoot = materializedPreview ? "master" : resolveMasterRoot(parsed);
    const headers = materializedPreview?.validatedFields.master ?? config.sources.master.detectedHeaders;

    return headers.map((header) => ({
        id: `master:${header}`,
        label: header,
        path: `${masterRoot}.${header}`,
        insertText: `{{${masterRoot}.${header}}}`,
        scope: "master" as const,
        type: "field",
    }));
}

function buildTransactionVariables(dataSource: string) {
    const config = extractDataSourceConfiguration(dataSource);
    const materializedPreview = extractMaterializedDataSourcePreview(dataSource);
    const headers = materializedPreview?.validatedFields.transactions ?? config.sources.transaction.detectedHeaders;

    return headers.map((header) => ({
        id: `transactions:${header}`,
        label: header,
        path: `transactions.0.${header}`,
        insertText: `{{transactions.0.${header}}}`,
        scope: "transactions" as const,
        type: "field",
        detail: `Row scope: ${header}`,
    }));
}

export function buildTemplateVariableSections(ast: DslAst, dataSource: string): TemplateVariableSection[] {
    return [
        {
            id: "template",
            label: "Template",
            description: "Variables declared inside <Globals> using <Var />.",
            emptyMessage: "Add <Var name=\"...\" type=\"...\" /> entries inside <Globals> to create template-level variables.",
            items: buildTemplateVariables(ast),
        },
        {
            id: "master",
            label: "Master",
            description: "Fields detected from the configured master data source.",
            emptyMessage: "Master dataset headers will appear after the data source configuration is validated.",
            items: buildMasterVariables(dataSource),
        },
        {
            id: "transactions",
            label: "Transactions",
            description: "Fields detected from the configured transaction data source.",
            emptyMessage: "Transaction dataset headers will appear after the data source configuration is validated.",
            items: buildTransactionVariables(dataSource),
        },
    ];
}