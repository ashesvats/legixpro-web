import { jsPDF } from "jspdf";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthSession } from "@/lib/auth.types";
import {
    buildCustomerFilterWhere as buildCustomerWhereFromDefinition,
    mergeCustomerWhere,
    parseCustomerFilterDefinitionInput,
} from "@/lib/customers/customer-filter-query";
import { renderStoredEmailTemplate } from "@/lib/email-templates/service";
import { createFileReference, createFolder, getNodeByPath } from "@/lib/files/file-service";
import { storeGeneratedBuffer } from "@/lib/files/file-storage";
import type { FileUserContext } from "@/lib/files/file-types";
import { renderSmsTemplateSource } from "@/lib/sms-templates/render";
import { normalizeSmsTemplateVariables } from "@/lib/sms-templates/variables";
import {
    recordDummyEmailDelivery,
    recordDummySmsDelivery,
    recordFailedEmailLog,
    recordFailedSmsLog,
    recordSkippedEmailLog,
    recordSkippedSmsLog,
} from "@/lib/workflows/dummy-delivery";
import { formatValue, interpolateText, isTruthy, resolvePath } from "@/components/template/editor/dsl/evaluate";
import { parseDsl } from "@/components/template/editor/dsl/parser";
import type { DslAst, DslNode, StatementData } from "@/components/template/editor/dsl/types";
import {
    migrateLegacyTemplateToDefinition,
    type StatementTemplateDefinition,
} from "@/components/template/editor/statement-template-definition";
import type { CustomerFilterDefinition } from "@/components/customers/customer-filters";
import {
    transactionFilterDefinitionSchema,
    type TransactionFilterDefinition,
} from "@/components/transactions/transaction-filters";
import {
    getWorkflowNodeChannel,
    migrateWorkflowDefinition,
    planWorkflowExecution,
    type WorkflowDefinition,
    type WorkflowNode,
} from "@/components/workflows/editor/workflow-definition";

type WorkflowRunModeValue = "DRY" | "LIVE";

type StatementPeriod = {
    from: string;
    to: string;
};

type WorkflowRuntimeInputSnapshot = {
    trigger: WorkflowDefinition["trigger"];
    statementPeriod: StatementPeriod;
    generatedAt: string;
    isTestRun: boolean;
};

type StatementExecutionArtifact = {
    generatedArtifactId: string;
    fileNodeId: string;
    customerId: string;
    customerUid: string;
    customerFullName: string;
    statementPeriod: StatementPeriod;
    generatedAt: string;
    downloadPath: string;
    storageFolderPath: string;
    email: string | null;
    mobile: string | null;
    whatsapp: string | null;
};

type StatementExecutionResult = {
    kind: "statement";
    templateId: string;
    artifacts: StatementExecutionArtifact[];
    skippedCustomers: Array<{
        customerId: string;
        customerUid: string;
        reason: string;
    }>;
};

type CommunicationExecutionResult = {
    kind: "communication";
    channel: "email" | "sms" | "whatsapp";
    communicationRunIds: string[];
    successCount: number;
    skippedCount: number;
    failedCount: number;
};

export type WorkflowNodeExecutionResult = StatementExecutionResult | CommunicationExecutionResult;

export type WorkflowExecutionSummary = {
    runId: string;
    status: "COMPLETED" | "FAILED";
    mode: WorkflowRunModeValue;
    statementPeriod: StatementPeriod;
    nodeResults: Record<string, WorkflowNodeExecutionResult>;
};

type ParsedTransactionFilter = {
    customerFilterDefinition: CustomerFilterDefinition;
    transactionFilterDefinition: TransactionFilterDefinition;
};

function toFileUserContext(session: AuthSession): FileUserContext {
    return {
        userId: session.user.id,
        roleNames: session.roles,
        permissions: session.permissions,
    };
}

function resolveTemplateValue(path: string, source: Record<string, unknown>) {
    return path.split(".").reduce<unknown>((current, segment) => {
        if (current === null || current === undefined || !segment) {
            return undefined;
        }

        if (Array.isArray(current) && /^\d+$/.test(segment)) {
            return current[Number(segment)];
        }

        if (typeof current === "object") {
            return (current as Record<string, unknown>)[segment];
        }

        return undefined;
    }, source);
}

function interpolateRuntimeTemplate(template: string, source: Record<string, unknown>) {
    return template.replace(/{{\s*([^}]+?)\s*}}/g, (_match, expression: string) => {
        const value = resolveTemplateValue(expression.trim(), source);
        if (value === null || value === undefined) {
            return "";
        }

        return String(value);
    });
}

function toIsoDate(date: Date) {
    return date.toISOString().slice(0, 10);
}

function startOfUtcMonth(year: number, monthIndex: number) {
    return new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
}

function endOfUtcDay(year: number, monthIndex: number, day: number) {
    return new Date(Date.UTC(year, monthIndex, day, 23, 59, 59, 999));
}

function resolveStatementPeriod(strategy: WorkflowDefinition["inputs"]["statementPeriod"]["strategy"], now = new Date()): StatementPeriod {
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();

    switch (strategy) {
        case "previous_calendar_month": {
            const previousMonth = month === 0 ? 11 : month - 1;
            const previousMonthYear = month === 0 ? year - 1 : year;
            const from = startOfUtcMonth(previousMonthYear, previousMonth);
            const to = endOfUtcDay(previousMonthYear, previousMonth + 1, 0);
            return { from: toIsoDate(from), to: toIsoDate(to) };
        }
        case "current_calendar_month": {
            const from = startOfUtcMonth(year, month);
            const to = endOfUtcDay(year, month + 1, 0);
            return { from: toIsoDate(from), to: toIsoDate(to) };
        }
        case "previous_calendar_quarter": {
            const currentQuarterStartMonth = Math.floor(month / 3) * 3;
            const previousQuarterStartMonth = currentQuarterStartMonth - 3;
            const quarterYear = previousQuarterStartMonth < 0 ? year - 1 : year;
            const normalizedStartMonth = previousQuarterStartMonth < 0 ? previousQuarterStartMonth + 12 : previousQuarterStartMonth;
            const from = startOfUtcMonth(quarterYear, normalizedStartMonth);
            const to = endOfUtcDay(quarterYear, normalizedStartMonth + 3, 0);
            return { from: toIsoDate(from), to: toIsoDate(to) };
        }
        case "previous_calendar_week": {
            const currentDay = now.getUTCDay();
            const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
            const currentWeekStart = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() - distanceToMonday, 0, 0, 0, 0));
            const previousWeekStart = new Date(currentWeekStart);
            previousWeekStart.setUTCDate(previousWeekStart.getUTCDate() - 7);
            const previousWeekEnd = new Date(previousWeekStart);
            previousWeekEnd.setUTCDate(previousWeekEnd.getUTCDate() + 6);
            return { from: toIsoDate(previousWeekStart), to: toIsoDate(previousWeekEnd) };
        }
        case "custom_range":
            throw new Error("Custom statement-period ranges are not supported by the workflow runner yet.");
        default:
            throw new Error(`Unsupported statement-period strategy: ${strategy satisfies never}`);
    }
}

function buildSavedTransactionFilterWhere(condition: TransactionFilterDefinition["transactionDate"]): Prisma.TransactionWhereInput {
    if (condition.operator === "between") {
        return {
            transactionDate: {
                gte: new Date(`${condition.value.from}T00:00:00.000Z`),
                lte: new Date(`${condition.value.to}T23:59:59.999Z`),
            },
        };
    }

    if (condition.operator === "onOrAfter") {
        return {
            transactionDate: {
                gte: new Date(`${condition.value}T00:00:00.000Z`),
            },
        };
    }

    return {
        transactionDate: {
            lte: new Date(`${condition.value}T23:59:59.999Z`),
        },
    };
}

function buildStatementPeriodWhere(statementPeriod: StatementPeriod): Prisma.TransactionWhereInput {
    return {
        transactionDate: {
            gte: new Date(`${statementPeriod.from}T00:00:00.000Z`),
            lte: new Date(`${statementPeriod.to}T23:59:59.999Z`),
        },
    };
}

function mergeTransactionWhere(...clauses: Array<Prisma.TransactionWhereInput | undefined>): Prisma.TransactionWhereInput {
    const filteredClauses = clauses.filter((clause): clause is Prisma.TransactionWhereInput => Boolean(clause));

    if (filteredClauses.length === 0) {
        return {};
    }

    if (filteredClauses.length === 1) {
        return filteredClauses[0]!;
    }

    return {
        AND: filteredClauses,
    };
}

async function parseSavedTransactionFilter(transactionFilterId: string | null): Promise<ParsedTransactionFilter | null> {
    if (!transactionFilterId) {
        return null;
    }

    const transactionFilter = await prisma.transactionFilter.findUnique({
        where: { id: transactionFilterId },
        select: {
            definition: true,
            customerFilter: {
                select: {
                    definition: true,
                },
            },
        },
    });

    if (!transactionFilter) {
        return null;
    }

    const customerDefinition = parseCustomerFilterDefinitionInput(transactionFilter.customerFilter.definition);
    if (!customerDefinition.ok) {
        throw new Error(customerDefinition.error);
    }

    const normalizedDefinition = typeof transactionFilter.definition === "string"
        ? JSON.parse(transactionFilter.definition) as unknown
        : transactionFilter.definition;
    const parsedTransaction = transactionFilterDefinitionSchema.parse(normalizedDefinition);

    return {
        customerFilterDefinition: customerDefinition.value,
        transactionFilterDefinition: parsedTransaction,
    };
}

function sanitizeFileNamePart(value: string) {
    return value.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").slice(0, 80);
}

function attr(node: DslNode, name: string): string | undefined {
    const value = node.attrs[name];
    return typeof value === "string" ? value : undefined;
}

function renderTextChildren(node: DslNode, data: StatementData): string {
    return node.children
        .map((child) => {
            if (child.type === "TextNode") {
                return interpolateText(child.value, { data });
            }

            if (child.type === "Interpolation") {
                const [path, format] = child.expression.split("|").map((value) => value.trim());
                return formatValue(resolvePath(path, { data }), format);
            }

            return "";
        })
        .join("")
        .trim();
}

function extractNodeLines(node: DslNode, data: StatementData): string[] {
    switch (node.type) {
        case "Header":
        case "Footer":
        case "Column":
        case "Grid":
        case "Root":
        case "Page":
            return node.children.flatMap((child) => ("children" in child ? extractNodeLines(child, data) : []));
        case "Section": {
            const title = attr(node, "title");
            const childLines = node.children.flatMap((child) => ("children" in child ? extractNodeLines(child, data) : []));
            return title ? [title, ...childLines] : childLines;
        }
        case "Row":
            return node.children.flatMap((child) => ("children" in child ? extractNodeLines(child, data) : []));
        case "Divider":
            return ["----------------------------------------"];
        case "Text": {
            const line = renderTextChildren(node, data);
            return line ? [line] : [];
        }
        case "Field":
            return [`${attr(node, "label") ?? "Field"}: ${formatValue(resolvePath(attr(node, "path"), { data }), attr(node, "format"))}`];
        case "SummaryItem":
            return [`${attr(node, "label") ?? "Summary"}: ${formatValue(resolvePath(attr(node, "path"), { data }), attr(node, "format"))}`];
        case "Table": {
            const source = resolvePath(attr(node, "source"), { data });
            const rows = Array.isArray(source) ? source : [];
            const columns = node.children.filter((child): child is DslNode => "children" in child && child.type === "Column");
            const headerLine = columns.map((column) => attr(column, "header") ?? attr(column, "path") ?? "").join(" | ").trim();
            const rowLines = rows.map((row) =>
                columns
                    .map((column) => formatValue(resolvePath(attr(column, "path"), { data: row as StatementData }), attr(column, "format")))
                    .join(" | "),
            );
            return [headerLine, ...rowLines].filter((line) => line.length > 0);
        }
        case "If":
            return isTruthy(resolvePath(attr(node, "test"), { data }))
                ? node.children.flatMap((child) => ("children" in child ? extractNodeLines(child, data) : []))
                : [];
        case "Each": {
            const source = resolvePath(attr(node, "source"), { data });
            if (!Array.isArray(source)) {
                return [];
            }

            return source.flatMap((row) =>
                node.children.flatMap((child) => {
                    if (!("children" in child)) {
                        return [];
                    }

                    const rowData = {
                        ...data,
                        ...(row && typeof row === "object" && !Array.isArray(row) ? row as Record<string, unknown> : {}),
                    };
                    return extractNodeLines(child, rowData);
                }),
            );
        }
        case "QR":
            return [`QR: ${formatValue(resolvePath(attr(node, "value"), { data }))}`];
        case "Image":
            return attr(node, "alt") ? [`Image: ${attr(node, "alt")}`] : [];
        default:
            return [];
    }
}

function extractStatementPages(ast: DslAst, data: StatementData) {
    return ast.children
        .filter((child): child is DslNode => "children" in child && child.type === "Page")
        .map((page) => extractNodeLines(page, data));
}

function renderStatementPdfBuffer(definition: StatementTemplateDefinition, data: StatementData) {
    const parsed = parseDsl(definition.presentation.dsl);
    const pages = extractStatementPages(parsed.ast, data);
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const marginX = 40;
    const marginY = 40;

    pages.forEach((lines, pageIndex) => {
        if (pageIndex > 0) {
            doc.addPage();
        }

        let cursorY = marginY;
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) {
                cursorY += 8;
                continue;
            }

            const wrappedLines = doc.splitTextToSize(line, pageWidth - marginX * 2) as string[];
            for (const wrappedLine of wrappedLines) {
                if (cursorY > pageHeight - marginY) {
                    doc.addPage();
                    cursorY = marginY;
                }

                doc.text(wrappedLine, marginX, cursorY);
                cursorY += 14;
            }
        }
    });

    return Buffer.from(doc.output("arraybuffer"));
}

async function ensureLogicalFolder(nodePath: string, userContext: FileUserContext) {
    const normalizedSegments = nodePath
        .split("/")
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0);

    if (normalizedSegments.length === 0) {
        throw new Error("Workflow storage folder path cannot be empty.");
    }

    let currentPath = "";
    let currentFolderId: string | null = null;

    for (const segment of normalizedSegments) {
        currentPath = currentPath ? `${currentPath}/${segment}` : segment;
        const existing = await getNodeByPath(currentPath, userContext, { expectedType: "FOLDER" });
        if (existing) {
            currentFolderId = existing.id;
            continue;
        }

        const created = await createFolder({ parentId: currentFolderId, name: segment }, userContext);
        currentFolderId = created.id;
    }

    if (!currentFolderId) {
        throw new Error("Unable to resolve workflow storage folder.");
    }

    return {
        folderId: currentFolderId,
        logicalPath: normalizedSegments.join("/"),
    };
}

async function loadStatementTemplateDefinition(templateId: string) {
    const template = await prisma.template.findUnique({
        where: { id: templateId },
        select: {
            id: true,
            name: true,
            status: true,
            definition: true,
            source: true,
            dataSource: true,
        },
    });

    if (!template || template.status !== "PUBLISHED") {
        throw new Error("Statement node requires a published statement template.");
    }

    return {
        id: template.id,
        name: template.name,
        definition: migrateLegacyTemplateToDefinition({
            definition: template.definition,
            source: template.source,
            dataSource: template.dataSource,
        }),
    };
}

async function executeStatementNode(input: {
    workflowId: string;
    workflowName: string;
    workflowRunId: string;
    workflowRunStepId: string;
    node: Extract<WorkflowNode, { type: "statement.run_template" }>;
    runtimeInput: WorkflowRuntimeInputSnapshot;
    session: AuthSession;
}): Promise<StatementExecutionResult> {
    const statementTemplateId = input.node.config.statementTemplateId;
    if (!statementTemplateId) {
        throw new Error("Statement node is missing a statement template.");
    }

    const template = await loadStatementTemplateDefinition(statementTemplateId);
    const definition = template.definition;
    const fileUserContext = toFileUserContext(input.session);

    let customerWhere: Prisma.CustomerWhereInput | undefined;
    if (definition.audienceScope.customerFilterRef) {
        const customerFilter = await prisma.customerFilter.findUnique({
            where: { id: definition.audienceScope.customerFilterRef },
            select: { definition: true },
        });

        if (!customerFilter) {
            throw new Error("Saved customer filter referenced by the statement template no longer exists.");
        }

        const parsed = parseCustomerFilterDefinitionInput(customerFilter.definition);
        if (!parsed.ok) {
            throw new Error(parsed.error);
        }

        customerWhere = buildCustomerWhereFromDefinition(parsed.value);
    }

    const savedTransactionFilter = await parseSavedTransactionFilter(definition.audienceScope.transactionFilterRef);
    if (savedTransactionFilter) {
        customerWhere = mergeCustomerWhere(
            customerWhere,
            buildCustomerWhereFromDefinition(savedTransactionFilter.customerFilterDefinition),
        );
    }
    const customers = await prisma.customer.findMany({
        where: customerWhere,
        include: {
            labels: {
                include: {
                    label: true,
                },
            },
        },
        orderBy: [{ fullName: "asc" }],
    });

    const artifacts: StatementExecutionArtifact[] = [];
    const skippedCustomers: StatementExecutionResult["skippedCustomers"] = [];

    for (const customer of customers) {
        const transactions = await prisma.transaction.findMany({
            where: mergeTransactionWhere(
                { customerUid: customer.uid },
                savedTransactionFilter ? buildSavedTransactionFilterWhere(savedTransactionFilter.transactionFilterDefinition.transactionDate) : undefined,
                buildStatementPeriodWhere(input.runtimeInput.statementPeriod),
            ),
            orderBy: [{ transactionDate: "asc" }, { createdAt: "asc" }],
        });

        if (transactions.length === 0 && definition.dataContract.transactionUsage.mode === "required") {
            skippedCustomers.push({
                customerId: customer.id,
                customerUid: customer.uid,
                reason: "No transactions matched the runtime statement period and saved transaction scope.",
            });
            continue;
        }

        const generatedAt = input.runtimeInput.generatedAt;
        const statementData: StatementData = {
            customer: {
                id: customer.id,
                uid: customer.uid,
                firstName: customer.firstName,
                lastName: customer.lastName,
                fullName: customer.fullName,
                mobile: customer.mobile,
                whatsapp: customer.whatsapp,
                email: customer.email,
                whatsappOpted: customer.whatsappOpted,
                mobileOpted: customer.mobileOpted,
                emailOpted: customer.emailOpted,
                deliveryOpted: customer.deliveryOpted,
                source: customer.source,
                createdAt: customer.createdAt.toISOString(),
                updatedAt: customer.updatedAt.toISOString(),
                metadata: customer.metadata,
                labels: customer.labels.map((entry) => entry.label.name),
            },
            transactions: transactions.map((transaction) => ({
                id: transaction.id,
                customerUid: transaction.customerUid,
                transactionDate: transaction.transactionDate.toISOString(),
                description: transaction.description,
                referenceNumber: transaction.referenceNumber,
                metadata: transaction.metadata,
                createdAt: transaction.createdAt.toISOString(),
                updatedAt: transaction.updatedAt.toISOString(),
            })),
            statement: {
                period: input.runtimeInput.statementPeriod,
                generatedAt,
            },
            workflow: {
                id: input.workflowId,
                runId: input.workflowRunId,
                mode: "dry",
            },
            artifact: {},
        };

        const pdfBuffer = renderStatementPdfBuffer(definition, statementData);
        const storageSource = {
            customer: statementData.customer as Record<string, unknown>,
            statement: statementData.statement as Record<string, unknown>,
            workflow: statementData.workflow as Record<string, unknown>,
            artifact: {},
        };
        const storageFolderTemplate = definition.runtime.storageFolderTemplate.trim()
            || `Workflow Outputs/${sanitizeFileNamePart(input.workflowName)}/${input.runtimeInput.statementPeriod.from}`;
        const storageFolderPath = interpolateRuntimeTemplate(storageFolderTemplate, storageSource)
            .replace(/^\/+/, "")
            .replace(/\/+/g, "/")
            .trim();
        const folder = await ensureLogicalFolder(storageFolderPath, fileUserContext);

        const stored = await storeGeneratedBuffer({
            buffer: pdfBuffer,
            extension: ".pdf",
            mimeType: "application/pdf",
        });

        const fileName = sanitizeFileNamePart(
            `${template.name}-${customer.uid}-${input.runtimeInput.statementPeriod.from}-to-${input.runtimeInput.statementPeriod.to}.pdf`,
        );
        const fileNode = await createFileReference({
            parentId: folder.folderId,
            name: fileName,
            storagePath: stored.storagePath,
            mimeType: stored.mimeType,
            extension: stored.extension,
            sizeBytes: stored.sizeBytes,
            checksum: stored.checksum,
            metadata: {
                workflowId: input.workflowId,
                workflowRunId: input.workflowRunId,
                statementTemplateId: template.id,
                customerId: customer.id,
                customerUid: customer.uid,
                statementPeriod: input.runtimeInput.statementPeriod,
                pdfPasswordTemplate: definition.runtime.pdfPasswordTemplate,
            },
        }, fileUserContext);

        const generatedArtifact = await prisma.generatedArtifact.create({
            data: {
                workflowRunId: input.workflowRunId,
                workflowRunStepId: input.workflowRunStepId,
                nodeId: input.node.id,
                kind: "PDF",
                fileNodeId: fileNode.id,
                metadata: {
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    statementTemplateId: template.id,
                    customerId: customer.id,
                    customerUid: customer.uid,
                    storageFolderPath: folder.logicalPath,
                    statementPeriod: input.runtimeInput.statementPeriod,
                    generatedAt,
                },
            },
            select: {
                id: true,
            },
        });

        artifacts.push({
            generatedArtifactId: generatedArtifact.id,
            fileNodeId: fileNode.id,
            customerId: customer.id,
            customerUid: customer.uid,
            customerFullName: customer.fullName,
            statementPeriod: input.runtimeInput.statementPeriod,
            generatedAt,
            downloadPath: `/files/${fileNode.id}/download`,
            storageFolderPath: folder.logicalPath,
            email: customer.email,
            mobile: customer.mobile,
            whatsapp: customer.whatsapp,
        });
    }

    return {
        kind: "statement",
        templateId: template.id,
        artifacts,
        skippedCustomers,
    };
}

async function createCommunicationEvent(communicationRunId: string, type: string, payload: Prisma.InputJsonValue | null) {
    await prisma.communicationRunEvent.create({
        data: {
            communicationRunId,
            type,
            payload: payload ?? Prisma.JsonNull,
        },
    });
}

function buildSmsCustomerData(artifact: StatementExecutionArtifact) {
    return {
        "customer.uid": artifact.customerUid,
        "customer.fullName": artifact.customerFullName,
        "customer.firstName": artifact.customerFullName.split(" ")[0] ?? artifact.customerFullName,
        "customer.email": artifact.email ?? "",
        "customer.mobile": artifact.mobile ?? "",
        "customer.whatsapp": artifact.whatsapp ?? "",
        "template.statement_link": artifact.downloadPath,
        "template.statement_period_from": artifact.statementPeriod.from,
        "template.statement_period_to": artifact.statementPeriod.to,
    };
}

async function executeCommunicationNode(input: {
    workflowId: string;
    workflowRunId: string;
    workflowRunStepId: string;
    runtimeInput: WorkflowRuntimeInputSnapshot;
    node: Extract<WorkflowNode, { type: "communication.email" | "communication.sms" | "communication.whatsapp" }>;
    upstreamStatementResults: StatementExecutionArtifact[];
}): Promise<CommunicationExecutionResult> {
    const communicationTemplateId = input.node.config.communicationTemplateId;
    const channel = getWorkflowNodeChannel(input.node);

    if (input.node.type === "communication.whatsapp") {
        throw new Error("WhatsApp workflow nodes are coming soon and cannot execute yet.");
    }

    if (!communicationTemplateId) {
        throw new Error("Communication node is missing a communication template.");
    }

    if (input.upstreamStatementResults.length === 0) {
        return {
            kind: "communication",
            channel,
            communicationRunIds: [],
            successCount: 0,
            skippedCount: 0,
            failedCount: 0,
        };
    }

    const communicationRunIds: string[] = [];
    let successCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const artifact of input.upstreamStatementResults) {
        const recipient =
            channel === "email"
                ? artifact.email
                : channel === "sms"
                    ? artifact.mobile
                    : artifact.whatsapp;

        const communicationRun = await prisma.communicationRun.create({
            data: {
                workflowRunId: input.workflowRunId,
                workflowRunStepId: input.workflowRunStepId,
                channel: channel.toUpperCase() as "EMAIL" | "SMS" | "WHATSAPP",
                mode: "DRY",
                status: recipient ? "PENDING" : "SKIPPED",
                templateId: communicationTemplateId,
                recipientSnapshot: {
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                },
                payloadSnapshot: {
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    statementPeriod: artifact.statementPeriod,
                },
            },
            select: {
                id: true,
            },
        });

        communicationRunIds.push(communicationRun.id);

        if (!recipient) {
            if (channel === "email") {
                await recordSkippedEmailLog({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    reason: `Customer is missing a ${channel} recipient.`,
                });
            } else {
                await recordSkippedSmsLog({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    reason: `Customer is missing a ${channel} recipient.`,
                });
            }
            skippedCount += 1;
            await createCommunicationEvent(communicationRun.id, "dry.skipped", {
                reason: `Customer is missing a ${channel} recipient.`,
            });
            continue;
        }

        try {
            if (channel === "email") {
                const rendered = await renderStoredEmailTemplate({
                    templateId: communicationTemplateId,
                    customerData: {
                        id: artifact.customerId,
                        uid: artifact.customerUid,
                        fullName: artifact.customerFullName,
                        firstName: artifact.customerFullName.split(" ")[0] ?? artifact.customerFullName,
                        email: artifact.email,
                        mobile: artifact.mobile,
                        whatsapp: artifact.whatsapp,
                    },
                    templateData: {
                        statement_link: artifact.downloadPath,
                        statement_period_from: artifact.statementPeriod.from,
                        statement_period_to: artifact.statementPeriod.to,
                    },
                });

                if (!rendered) {
                    throw new Error("Email template not found.");
                }

                const delivery = await recordDummyEmailDelivery({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    channel: "email",
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    subject: rendered.subject,
                    html: rendered.html,
                });

                await prisma.communicationRun.update({
                    where: { id: communicationRun.id },
                    data: {
                        status: "COMPLETED",
                        payloadSnapshot: {
                            artifactFileNodeId: artifact.fileNodeId,
                            statementLink: artifact.downloadPath,
                            statementPeriod: artifact.statementPeriod,
                            subject: rendered.subject,
                            html: rendered.html,
                            providerReference: delivery.providerReference,
                        },
                    },
                });
                await createCommunicationEvent(communicationRun.id, "dry.rendered", {
                    subject: rendered.subject,
                    providerReference: delivery.providerReference,
                });
                successCount += 1;
            } else if (channel === "sms") {
                const smsTemplate = await prisma.smsTemplate.findUnique({
                    where: { id: communicationTemplateId },
                    select: {
                        body: true,
                        templateVariables: true,
                    },
                });

                if (!smsTemplate) {
                    throw new Error("SMS template not found.");
                }

                const rendered = renderSmsTemplateSource({
                    body: smsTemplate.body,
                    templateVariables: normalizeSmsTemplateVariables(smsTemplate.templateVariables),
                    customerData: buildSmsCustomerData(artifact),
                });

                const delivery = await recordDummySmsDelivery({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    channel: "sms",
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    body: rendered.body,
                });

                await prisma.communicationRun.update({
                    where: { id: communicationRun.id },
                    data: {
                        status: "COMPLETED",
                        payloadSnapshot: {
                            artifactFileNodeId: artifact.fileNodeId,
                            statementLink: artifact.downloadPath,
                            statementPeriod: artifact.statementPeriod,
                            body: rendered.body,
                            missingKeys: rendered.missingKeys,
                            providerReference: delivery.providerReference,
                        },
                    },
                });
                await createCommunicationEvent(communicationRun.id, "dry.rendered", {
                    bodyPreview: rendered.body.slice(0, 120),
                    providerReference: delivery.providerReference,
                });
                successCount += 1;
            } else {
                throw new Error("Unsupported communication channel for dry execution.");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Unknown communication rendering error";
            failedCount += 1;
            await prisma.communicationRun.update({
                where: { id: communicationRun.id },
                data: {
                    status: "FAILED",
                    errorSnapshot: {
                        message: errorMessage,
                    },
                },
            });

            if (channel === "email") {
                await recordFailedEmailLog({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    errorMessage,
                });
            } else {
                await recordFailedSmsLog({
                    workflowId: input.workflowId,
                    workflowRunId: input.workflowRunId,
                    workflowRunStepId: input.workflowRunStepId,
                    communicationRunId: communicationRun.id,
                    templateId: communicationTemplateId,
                    customerId: artifact.customerId,
                    customerUid: artifact.customerUid,
                    recipient,
                    isTestRun: input.runtimeInput.isTestRun,
                    statementPeriod: artifact.statementPeriod,
                    artifactFileNodeId: artifact.fileNodeId,
                    statementLink: artifact.downloadPath,
                    errorMessage,
                });
            }

            await createCommunicationEvent(communicationRun.id, "dry.failed", {
                message: errorMessage,
            });
        }
    }

    return {
        kind: "communication",
        channel,
        communicationRunIds,
        successCount,
        skippedCount,
        failedCount,
    };
}

export async function executeWorkflowRun(input: {
    workflowId: string;
    session: AuthSession;
    mode?: WorkflowRunModeValue;
    isTestRun?: boolean;
    triggerType?: string;
}): Promise<WorkflowExecutionSummary> {
    const workflow = await prisma.workflow.findUnique({
        where: { id: input.workflowId },
        select: {
            id: true,
            name: true,
            definition: true,
        },
    });

    if (!workflow) {
        throw new Error("Workflow not found.");
    }

    const definition = migrateWorkflowDefinition(workflow.definition);
    const planned = planWorkflowExecution(definition);
    if (planned.hasCycle) {
        throw new Error("Workflow graph contains a cycle and cannot execute.");
    }

    const statementPeriod = resolveStatementPeriod(definition.inputs.statementPeriod.strategy);
    const generatedAt = new Date().toISOString();
    const runtimeInput: WorkflowRuntimeInputSnapshot = {
        trigger: definition.trigger,
        statementPeriod,
        generatedAt,
        isTestRun: input.isTestRun ?? input.mode !== "LIVE",
    };

    const workflowRun = await prisma.workflowRun.create({
        data: {
            workflowId: workflow.id,
            mode: input.mode ?? "DRY",
            status: "RUNNING",
            triggerType: input.triggerType ?? definition.trigger.type,
            inputSnapshot: runtimeInput,
            startedAt: new Date(),
        },
        select: {
            id: true,
        },
    });

    await prisma.workflow.update({
        where: { id: workflow.id },
        data: { stage: "IN_PROGRESS" },
    });

    const nodeResults: Record<string, WorkflowNodeExecutionResult> = {};

    try {
        for (const node of planned.nodeOrder) {
            const workflowRunStep = await prisma.workflowRunStep.create({
                data: {
                    workflowRunId: workflowRun.id,
                    nodeId: node.id,
                    nodeType: node.type,
                    status: "RUNNING",
                    inputSnapshot: runtimeInput,
                    startedAt: new Date(),
                },
                select: {
                    id: true,
                },
            });

            try {
                let result: WorkflowNodeExecutionResult;

                if (node.type === "statement.run_template") {
                    result = await executeStatementNode({
                        workflowId: workflow.id,
                        workflowName: workflow.name,
                        workflowRunId: workflowRun.id,
                        workflowRunStepId: workflowRunStep.id,
                        node,
                        runtimeInput,
                        session: input.session,
                    });
                } else {
                    const upstreamNodeIds = definition.edges.filter((edge) => edge.to === node.id).map((edge) => edge.from);
                    const upstreamArtifacts = upstreamNodeIds.flatMap((nodeId) => {
                        const previousResult = nodeResults[nodeId];
                        return previousResult?.kind === "statement" ? previousResult.artifacts : [];
                    });

                    result = await executeCommunicationNode({
                        workflowId: workflow.id,
                        workflowRunId: workflowRun.id,
                        workflowRunStepId: workflowRunStep.id,
                        runtimeInput,
                        node,
                        upstreamStatementResults: upstreamArtifacts,
                    });
                }

                nodeResults[node.id] = result;
                await prisma.workflowRunStep.update({
                    where: { id: workflowRunStep.id },
                    data: {
                        status: result.kind === "communication" && result.successCount === 0 && result.skippedCount > 0 ? "SKIPPED" : "COMPLETED",
                        outputSnapshot: result,
                        completedAt: new Date(),
                    },
                });
            } catch (error) {
                await prisma.workflowRunStep.update({
                    where: { id: workflowRunStep.id },
                    data: {
                        status: "FAILED",
                        errorSnapshot: {
                            message: error instanceof Error ? error.message : "Unknown workflow step error",
                        },
                        completedAt: new Date(),
                    },
                });

                throw error;
            }
        }

        await prisma.workflowRun.update({
            where: { id: workflowRun.id },
            data: {
                status: "COMPLETED",
                outputSnapshot: nodeResults,
                completedAt: new Date(),
            },
        });

        await prisma.workflow.update({
            where: { id: workflow.id },
            data: { stage: "IDLE" },
        });

        return {
            runId: workflowRun.id,
            status: "COMPLETED",
            mode: input.mode ?? "DRY",
            statementPeriod,
            nodeResults,
        };
    } catch (error) {
        await prisma.workflowRun.update({
            where: { id: workflowRun.id },
            data: {
                status: "FAILED",
                errorSnapshot: {
                    message: error instanceof Error ? error.message : "Unknown workflow execution error",
                },
                completedAt: new Date(),
            },
        });

        await prisma.workflow.update({
            where: { id: workflow.id },
            data: { stage: "ERROR" },
        });

        throw error;
    }
}
