import { z } from "zod";
import { customerFields, transactionFields } from "@/config/template-fields";
import { blankTemplate, sampleData } from "./samples";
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
    };
    runtime: {
        pdfPasswordTemplate: string;
        storageFolderTemplate: string;
        pdfOption: "standard" | "high-quality" | "compressed";
        requiredInputs: string[];
        artifacts: Array<"pdf" | "summary_json">;
        dataAvailabilityPreconditions: string[];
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
    | "runtime";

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
    }),
    runtime: z.object({
        pdfPasswordTemplate: z.string(),
        storageFolderTemplate: z.string(),
        pdfOption: z.enum(["standard", "high-quality", "compressed"]),
        requiredInputs: z.array(z.string()),
        artifacts: z.array(z.enum(["pdf", "summary_json"])),
        dataAvailabilityPreconditions: z.array(z.string()),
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
        },
        runtime: {
            pdfPasswordTemplate: input?.pdfPasswordTemplate ?? "",
            storageFolderTemplate: input?.storageFolderTemplate ?? "",
            pdfOption: input?.pdfOption ?? "standard",
            requiredInputs: [],
            artifacts: ["pdf"],
            dataAvailabilityPreconditions: [],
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

type LegacyTemplateDefinition = {
    dataContract?: {
        statementPeriod?: {
            required?: boolean;
        };
    };
    audienceScope?: {
        customerFilterRef?: string | null;
        transactionFilterRef?: string | null;
    };
    runtime?: {
        pdfPasswordTemplate?: string;
        storageFolderTemplate?: string;
        pdfOption?: StatementTemplateDefinition["runtime"]["pdfOption"];
        requiredInputs?: string[];
        artifacts?: Array<StatementTemplateDefinition["runtime"]["artifacts"][number]>;
        dataAvailabilityPreconditions?: string[];
    };
    preview?: {
        sampleCustomerId?: string | null;
        sampleTransactionFilterId?: string | null;
        sampleStatementPeriod?: {
            from?: string;
            to?: string;
        };
        sampleData?: string;
    };
};

export function migrateLegacyTemplateToDefinition(input: {
    source: string;
    dataSource: string;
    definition?: unknown;
}) {
    const parsedDefinition = statementTemplateDefinitionSchema.safeParse(input.definition);
    if (parsedDefinition.success) {
        return syncDefinitionWithDsl(parsedDefinition.data);
    }

    const nextDefinition = createDefaultStatementTemplateDefinition({
        dsl: input.source,
        sampleDataSource: input.dataSource,
    });

    if (!input.definition || typeof input.definition !== "object" || Array.isArray(input.definition)) {
        return nextDefinition;
    }

    const legacy = input.definition as LegacyTemplateDefinition;

    return syncDefinitionWithDsl({
        ...nextDefinition,
        dataContract: {
            ...nextDefinition.dataContract,
            statementPeriod: {
                required: typeof legacy.dataContract?.statementPeriod?.required === "boolean"
                    ? legacy.dataContract.statementPeriod.required
                    : nextDefinition.dataContract.statementPeriod.required,
            },
        },
        audienceScope: {
            customerFilterRef: typeof legacy.audienceScope?.customerFilterRef === "string" ? legacy.audienceScope.customerFilterRef : null,
            transactionFilterRef: typeof legacy.audienceScope?.transactionFilterRef === "string" ? legacy.audienceScope.transactionFilterRef : null,
        },
        runtime: {
            pdfPasswordTemplate: typeof legacy.runtime?.pdfPasswordTemplate === "string"
                ? legacy.runtime.pdfPasswordTemplate
                : nextDefinition.runtime.pdfPasswordTemplate,
            storageFolderTemplate: typeof legacy.runtime?.storageFolderTemplate === "string"
                ? legacy.runtime.storageFolderTemplate
                : nextDefinition.runtime.storageFolderTemplate,
            pdfOption:
                legacy.runtime?.pdfOption === "standard" || legacy.runtime?.pdfOption === "high-quality" || legacy.runtime?.pdfOption === "compressed"
                    ? legacy.runtime.pdfOption
                    : nextDefinition.runtime.pdfOption,
            requiredInputs: Array.isArray(legacy.runtime?.requiredInputs)
                ? uniq(legacy.runtime.requiredInputs.filter((value): value is string => typeof value === "string"))
                : nextDefinition.runtime.requiredInputs,
            artifacts: Array.isArray(legacy.runtime?.artifacts)
                ? legacy.runtime.artifacts.filter(
                      (value): value is StatementTemplateDefinition["runtime"]["artifacts"][number] => value === "pdf" || value === "summary_json",
                  )
                : nextDefinition.runtime.artifacts,
            dataAvailabilityPreconditions: Array.isArray(legacy.runtime?.dataAvailabilityPreconditions)
                ? uniq(legacy.runtime.dataAvailabilityPreconditions.filter((value): value is string => typeof value === "string"))
                : nextDefinition.runtime.dataAvailabilityPreconditions,
        },
        preview: {
            sampleCustomerId: typeof legacy.preview?.sampleCustomerId === "string" ? legacy.preview.sampleCustomerId : null,
            sampleTransactionFilterId: typeof legacy.preview?.sampleTransactionFilterId === "string" ? legacy.preview.sampleTransactionFilterId : null,
            sampleStatementPeriod: {
                from: typeof legacy.preview?.sampleStatementPeriod?.from === "string"
                    ? legacy.preview.sampleStatementPeriod.from
                    : nextDefinition.preview.sampleStatementPeriod.from,
                to: typeof legacy.preview?.sampleStatementPeriod?.to === "string"
                    ? legacy.preview.sampleStatementPeriod.to
                    : nextDefinition.preview.sampleStatementPeriod.to,
            },
            sampleData: typeof legacy.preview?.sampleData === "string" ? legacy.preview.sampleData : nextDefinition.preview.sampleData,
        },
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

    if (definition.audienceScope.transactionFilterRef && !definition.audienceScope.customerFilterRef) {
        issues.push({
            category: "audience",
            severity: "error",
            message: "Select a customer filter before attaching a transaction filter so both scopes stay aligned.",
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
