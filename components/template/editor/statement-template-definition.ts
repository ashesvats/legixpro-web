import { z } from "zod";
import { blankTemplate, sampleData } from "./samples";
import { customerFields, transactionFields } from "@/config/template-fields";
import { parseDsl } from "./dsl/parser";
import type { Diagnostic, DslAst, DslNode } from "./dsl/types";
import { validateAst } from "./dsl/validator";

export type StatementTemplateFieldKey = {
    customer: string;
    transaction: string;
};

export type StatementTemplateDefinition = {
    schemaVersion: 1;
    presentation: {
        dsl: string;
    };
    dataContract: {
        root: {
            customer: "single";
            transactions: "collection";
        };
        customerFields: {
            required: string[];
            optional: string[];
        };
        transactionFields: {
            required: string[];
            optional: string[];
        };
        transactionUsage: {
            mode: "required" | "optional" | "empty_allowed" | "summary_only";
            emptyState: "render_empty_table" | "hide_table" | "show_message";
        };
        statementPeriod: {
            required: boolean;
            mode: "date_range" | "month" | "workflow_input";
        };
        components: {
            transactionTable: {
                source: "transactions";
                allowed: boolean;
            };
        };
    };
    audienceScope: {
        customerFilterRef: string | null;
        transactionFilterRef: string | null;
        requiresCustomerFilter: boolean;
        requiresTransactionFilter: boolean;
        joinRule: {
            customerField: string;
            transactionField: string;
        };
        statementPeriodRule: {
            type: "workflow_input" | "template_fixed" | "custom";
            mode: "date_range" | "month";
        };
        eligibilityRules: string[];
    };
    runtime: {
        pdfPasswordTemplate: string;
        storageFolderTemplate: string;
        pdfOption: "standard" | "high-quality" | "compressed";
        requiredInputs: string[];
        artifacts: Array<"pdf" | "summary_json">;
        dataAvailabilityPreconditions: string[];
    };
    workflowCompatibility: {
        deliveryChannels: Array<"email" | "sms" | "whatsapp">;
        communicationTemplateBindings: {
            email: string | null;
            sms: string | null;
            whatsapp: string | null;
        };
        outputVariables: string[];
        requiredWorkflowVariables: string[];
    };
    preview: {
        sampleCustomerId: string | null;
        sampleTransactionFilterId: string | null;
        sampleStatementPeriod: {
            from: string;
            to: string;
        };
        sampleData: string;
    };
};

export type StatementTemplateDefinitionValidationCategory =
    | "layout"
    | "dataContract"
    | "audience"
    | "runtime"
    | "workflow";

export type StatementTemplateDefinitionIssue = {
    category: StatementTemplateDefinitionValidationCategory;
    severity: "error" | "warning";
    message: string;
};

export type StatementTemplateDefinitionValidation = {
    ast: DslAst;
    layoutDiagnostics: Diagnostic[];
    dataDiagnostics: Diagnostic[];
    issues: StatementTemplateDefinitionIssue[];
    previewData: Record<string, unknown>;
};

const customerFieldKeys = customerFields.map((field) => field.key);
const transactionFieldKeys = transactionFields.map((field) => field.key);
const customerFieldKeySet = new Set<string>(customerFieldKeys);
const transactionFieldKeySet = new Set<string>(transactionFieldKeys);

const statementTemplateDefinitionSchema: z.ZodType<StatementTemplateDefinition> = z.object({
    schemaVersion: z.literal(1),
    presentation: z.object({
        dsl: z.string().min(1),
    }),
    dataContract: z.object({
        root: z.object({
            customer: z.literal("single"),
            transactions: z.literal("collection"),
        }),
        customerFields: z.object({
            required: z.array(z.string()),
            optional: z.array(z.string()),
        }),
        transactionFields: z.object({
            required: z.array(z.string()),
            optional: z.array(z.string()),
        }),
        transactionUsage: z.object({
            mode: z.enum(["required", "optional", "empty_allowed", "summary_only"]),
            emptyState: z.enum(["render_empty_table", "hide_table", "show_message"]),
        }),
        statementPeriod: z.object({
            required: z.boolean(),
            mode: z.enum(["date_range", "month", "workflow_input"]),
        }),
        components: z.object({
            transactionTable: z.object({
                source: z.literal("transactions"),
                allowed: z.boolean(),
            }),
        }),
    }),
    audienceScope: z.object({
        customerFilterRef: z.string().cuid().nullable(),
        transactionFilterRef: z.string().cuid().nullable(),
        requiresCustomerFilter: z.boolean(),
        requiresTransactionFilter: z.boolean(),
        joinRule: z.object({
            customerField: z.string().min(1),
            transactionField: z.string().min(1),
        }),
        statementPeriodRule: z.object({
            type: z.enum(["workflow_input", "template_fixed", "custom"]),
            mode: z.enum(["date_range", "month"]),
        }),
        eligibilityRules: z.array(z.string()),
    }),
    runtime: z.object({
        pdfPasswordTemplate: z.string(),
        storageFolderTemplate: z.string(),
        pdfOption: z.enum(["standard", "high-quality", "compressed"]),
        requiredInputs: z.array(z.string()),
        artifacts: z.array(z.enum(["pdf", "summary_json"])),
        dataAvailabilityPreconditions: z.array(z.string()),
    }),
    workflowCompatibility: z.object({
        deliveryChannels: z.array(z.enum(["email", "sms", "whatsapp"])),
        communicationTemplateBindings: z.object({
            email: z.string().cuid().nullable(),
            sms: z.string().cuid().nullable(),
            whatsapp: z.string().nullable(),
        }),
        outputVariables: z.array(z.string()),
        requiredWorkflowVariables: z.array(z.string()),
    }),
    preview: z.object({
        sampleCustomerId: z.string().cuid().nullable(),
        sampleTransactionFilterId: z.string().cuid().nullable(),
        sampleStatementPeriod: z.object({
            from: z.string(),
            to: z.string(),
        }),
        sampleData: z.string().min(2),
    }),
});

function uniq(values: string[]) {
    return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0))];
}

function parsePreviewData(source: string) {
    try {
        const parsed = JSON.parse(source) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return { data: parsed as Record<string, unknown>, diagnostics: [] as Diagnostic[] };
        }
    } catch (error) {
        return {
            data: sampleData,
            diagnostics: [{
                code: "DATA_INVALID_JSON",
                source: "data",
                severity: "error",
                message: error instanceof Error ? `Sample data JSON: ${error.message}` : "Sample data JSON is invalid",
                offset: 0,
                line: 1,
                column: 1,
            }] satisfies Diagnostic[],
        };
    }

    return { data: sampleData, diagnostics: [] as Diagnostic[] };
}

type ReferenceScope = "root" | "transaction-row" | "table-row";

function getAttr(node: DslNode, name: string) {
    const value = node.attrs[name];
    return typeof value === "string" ? value : undefined;
}

function normalizePath(path: string) {
    return path.split("|")[0]?.trim() ?? "";
}

function collectPathReference(
    rawPath: string,
    scope: ReferenceScope,
    referencedCustomerFields: Set<string>,
    referencedTransactionFields: Set<string>,
) {
    if (!rawPath || rawPath.includes("{{") || rawPath.startsWith("http") || rawPath.startsWith("data:")) {
        return;
    }

    const path = normalizePath(rawPath);
    if (!path) {
        return;
    }

    if ((scope === "transaction-row" || scope === "table-row") && !path.includes(".") && transactionFieldKeySet.has(path)) {
        referencedTransactionFields.add(path);
        return;
    }

    const segments = path.split(".");
    if (segments[0] === "customer" && segments[1] && segments.length === 2) {
        referencedCustomerFields.add(segments[1]);
        return;
    }

    if (segments[0] === "transactions" && /^\d+$/.test(segments[1] ?? "") && segments[2] && segments.length === 3) {
        referencedTransactionFields.add(segments[2]);
    }
}

function collectReferencesFromAst(ast: DslAst) {
    const referencedCustomerFields = new Set<string>();
    const referencedTransactionFields = new Set<string>();

    const visit = (node: DslNode, parent: DslNode | undefined, inheritedScope: ReferenceScope) => {
        const scope =
            parent?.type === "Table" && node.type === "Column" && getAttr(parent, "source") === "transactions"
                ? "table-row"
                : inheritedScope;

        for (const attrName of ["path", "source", "test", "value"]) {
            const attr = getAttr(node, attrName);
            if (attr) {
                collectPathReference(attr, scope, referencedCustomerFields, referencedTransactionFields);
            }
        }

        for (const child of node.children) {
            if (child.type === "Interpolation") {
                collectPathReference(child.expression, scope, referencedCustomerFields, referencedTransactionFields);
            }
        }

        const nextScope =
            node.type === "Each" && getAttr(node, "source") === "transactions"
                ? "transaction-row"
                : inheritedScope;

        for (const child of node.children) {
            if ("children" in child) {
                visit(child, node, nextScope);
            }
        }
    };

    visit(ast, undefined, "root");

    return {
        customerFields: [...referencedCustomerFields],
        transactionFields: [...referencedTransactionFields],
    };
}

function buildFieldBuckets(required: string[], allFields: string[]) {
    const normalizedRequired = uniq(required).filter((key) => allFields.includes(key));
    return {
        required: normalizedRequired,
        optional: allFields.filter((key) => !normalizedRequired.includes(key)),
    };
}

export function getStatementTemplateDetectedFields(definition: Pick<StatementTemplateDefinition, "presentation">) {
    const parsed = parseDsl(definition.presentation.dsl);
    const references = collectReferencesFromAst(parsed.ast);

    return {
        customerFields: uniq(references.customerFields).filter((key) => customerFieldKeySet.has(key)),
        transactionFields: uniq(references.transactionFields).filter((key) => transactionFieldKeySet.has(key)),
    };
}

export function createDefaultStatementTemplateDefinition(input?: {
    dsl?: string;
    sampleDataSource?: string;
    pdfPasswordTemplate?: string;
    storageFolderTemplate?: string;
    pdfOption?: "standard" | "high-quality" | "compressed";
}) {
    const definition: StatementTemplateDefinition = {
        schemaVersion: 1,
        presentation: {
            dsl: input?.dsl ?? blankTemplate,
        },
        dataContract: {
            root: {
                customer: "single",
                transactions: "collection",
            },
            customerFields: buildFieldBuckets([], customerFieldKeys),
            transactionFields: buildFieldBuckets([], transactionFieldKeys),
            transactionUsage: {
                mode: "required",
                emptyState: "render_empty_table",
            },
            statementPeriod: {
                required: false,
                mode: "date_range",
            },
            components: {
                transactionTable: {
                    source: "transactions",
                    allowed: true,
                },
            },
        },
        audienceScope: {
            customerFilterRef: null,
            transactionFilterRef: null,
            requiresCustomerFilter: false,
            requiresTransactionFilter: false,
            joinRule: {
                customerField: "uid",
                transactionField: "customerUid",
            },
            statementPeriodRule: {
                type: "workflow_input",
                mode: "date_range",
            },
            eligibilityRules: [],
        },
        runtime: {
            pdfPasswordTemplate: input?.pdfPasswordTemplate ?? "",
            storageFolderTemplate: input?.storageFolderTemplate ?? "",
            pdfOption: input?.pdfOption ?? "standard",
            requiredInputs: [],
            artifacts: ["pdf"],
            dataAvailabilityPreconditions: [],
        },
        workflowCompatibility: {
            deliveryChannels: [],
            communicationTemplateBindings: {
                email: null,
                sms: null,
                whatsapp: null,
            },
            outputVariables: ["artifact.statementPdfUrl"],
            requiredWorkflowVariables: [],
        },
        preview: {
            sampleCustomerId: null,
            sampleTransactionFilterId: null,
            sampleStatementPeriod: {
                from: "2026-01-01",
                to: "2026-01-31",
            },
            sampleData: input?.sampleDataSource ?? JSON.stringify(sampleData, null, 2),
        },
    };

    return syncDefinitionWithDsl(definition);
}

export function syncDefinitionWithDsl(definition: StatementTemplateDefinition): StatementTemplateDefinition {
    const detectedFields = getStatementTemplateDetectedFields(definition);

    return {
        ...definition,
        dataContract: {
            ...definition.dataContract,
            customerFields: buildFieldBuckets(
                uniq([
                    ...detectedFields.customerFields,
                    ...definition.dataContract.customerFields.required,
                ]),
                customerFieldKeys,
            ),
            transactionFields: buildFieldBuckets(
                uniq([
                    ...detectedFields.transactionFields,
                    ...definition.dataContract.transactionFields.required,
                ]),
                transactionFieldKeys,
            ),
        },
    };
}

export function migrateLegacyTemplateToDefinition(input: {
    source: string;
    dataSource: string;
    definition?: unknown;
}) {
    const parsedDefinition = statementTemplateDefinitionSchema.safeParse(input.definition);
    if (parsedDefinition.success) {
        return syncDefinitionWithDsl(parsedDefinition.data);
    }

    return createDefaultStatementTemplateDefinition({
        dsl: input.source,
        sampleDataSource: input.dataSource,
    });
}

export function validateStatementTemplateDefinition(
    definition: StatementTemplateDefinition,
): StatementTemplateDefinitionValidation {
    const preview = parsePreviewData(definition.preview.sampleData);
    const parsedDsl = parseDsl(definition.presentation.dsl);
    const layoutDiagnostics = [...parsedDsl.diagnostics, ...validateAst(parsedDsl.ast, preview.data)];
    const issues: StatementTemplateDefinitionIssue[] = [];
    const references = collectReferencesFromAst(parsedDsl.ast);

    for (const field of references.customerFields) {
        const declared = definition.dataContract.customerFields.required.includes(field) || definition.dataContract.customerFields.optional.includes(field);
        if (!declared) {
            issues.push({
                category: "dataContract",
                severity: "error",
                message: `Layout references customer.${field}, but the data contract does not declare it.`,
            });
        }
    }

    for (const field of references.transactionFields) {
        const declared = definition.dataContract.transactionFields.required.includes(field) || definition.dataContract.transactionFields.optional.includes(field);
        if (!declared) {
            issues.push({
                category: "dataContract",
                severity: "error",
                message: `Layout references transaction field "${field}", but the data contract does not declare it.`,
            });
        }
    }

    if (!definition.dataContract.components.transactionTable.allowed && definition.presentation.dsl.includes("<Table")) {
        issues.push({
            category: "dataContract",
            severity: "error",
            message: "The layout includes a transaction table while the data contract disables it.",
        });
    }

    if (definition.dataContract.components.transactionTable.source !== "transactions") {
        issues.push({
            category: "dataContract",
            severity: "error",
            message: 'Transaction table source must remain "transactions".',
        });
    }

    if (definition.audienceScope.requiresCustomerFilter && !definition.audienceScope.customerFilterRef) {
        issues.push({
            category: "audience",
            severity: "error",
            message: "Audience scope requires a customer filter, but none is selected.",
        });
    }

    if (definition.audienceScope.requiresTransactionFilter && !definition.audienceScope.transactionFilterRef) {
        issues.push({
            category: "audience",
            severity: "error",
            message: "Audience scope requires a transaction filter, but none is selected.",
        });
    }

    if (!definition.audienceScope.joinRule.customerField || !definition.audienceScope.joinRule.transactionField) {
        issues.push({
            category: "audience",
            severity: "error",
            message: "Audience scope must define both sides of the customer-to-transaction join rule.",
        });
    }

    for (const variable of [definition.runtime.pdfPasswordTemplate, definition.runtime.storageFolderTemplate]) {
        const matches = variable.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g);
        for (const match of matches) {
            const path = match[1]?.trim() ?? "";
            const allowed =
                path.startsWith("customer.") ||
                path.startsWith("statement.") ||
                path.startsWith("workflow.") ||
                path.startsWith("artifact.");
            if (!allowed) {
                issues.push({
                    category: "runtime",
                    severity: "error",
                    message: `Unsupported runtime variable "${path}" in interpolated template.`,
                });
            }
        }
    }

    for (const channel of definition.workflowCompatibility.deliveryChannels) {
        if (channel === "email" && !definition.workflowCompatibility.communicationTemplateBindings.email) {
            issues.push({
                category: "workflow",
                severity: "warning",
                message: "Email delivery is enabled without an email template binding.",
            });
        }

        if (channel === "sms" && !definition.workflowCompatibility.communicationTemplateBindings.sms) {
            issues.push({
                category: "workflow",
                severity: "warning",
                message: "SMS delivery is enabled without an SMS template binding.",
            });
        }

        if (channel === "whatsapp" && !definition.workflowCompatibility.communicationTemplateBindings.whatsapp) {
            issues.push({
                category: "workflow",
                severity: "warning",
                message: "WhatsApp delivery is enabled without a WhatsApp template binding.",
            });
        }
    }

    return {
        ast: parsedDsl.ast,
        layoutDiagnostics,
        dataDiagnostics: preview.diagnostics,
        issues,
        previewData: preview.data,
    };
}

export function definitionHasBlockingErrors(definition: StatementTemplateDefinition) {
    const validation = validateStatementTemplateDefinition(definition);
    const layoutHasErrors = [...validation.layoutDiagnostics, ...validation.dataDiagnostics].some((diagnostic) => diagnostic.severity === "error");
    const issueErrors = validation.issues.some((issue) => issue.severity === "error");

    return layoutHasErrors || issueErrors;
}

export function serializeTemplateDefinitionForPersistence(definition: StatementTemplateDefinition) {
    const synced = syncDefinitionWithDsl(definition);

    return {
        definition: synced,
        source: synced.presentation.dsl,
        dataSource: synced.preview.sampleData,
    };
}

export function parseStatementTemplateDefinition(input: unknown) {
    return statementTemplateDefinitionSchema.safeParse(input);
}
