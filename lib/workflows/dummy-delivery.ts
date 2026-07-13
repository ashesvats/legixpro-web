import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const statementPeriodSchema = z.object({
    from: z.string().trim().min(1),
    to: z.string().trim().min(1),
});

const dummyDeliveryRequestBaseSchema = z.object({
    workflowId: z.string().cuid(),
    workflowRunId: z.string().cuid(),
    workflowRunStepId: z.string().cuid().nullable().optional(),
    communicationRunId: z.string().cuid().nullable().optional(),
    templateId: z.string().cuid().nullable().optional(),
    customerId: z.string().cuid(),
    customerUid: z.string().trim().min(1),
    recipient: z.string().trim().min(1),
    isTestRun: z.boolean(),
    isDemo: z.boolean().default(false),
    statementPeriod: statementPeriodSchema,
    artifactFileNodeId: z.string().cuid().nullable().optional(),
    statementLink: z.string().trim().min(1),
});

export const dummyEmailDeliveryRequestSchema = dummyDeliveryRequestBaseSchema.extend({
    channel: z.literal("email"),
    subject: z.string().trim().min(1),
    html: z.string().trim().min(1),
});

export const dummySmsDeliveryRequestSchema = dummyDeliveryRequestBaseSchema.extend({
    channel: z.literal("sms"),
    body: z.string().trim().min(1),
});

export const dummyDeliveryResponseSchema = z.object({
    accepted: z.literal(true),
    status: z.literal("ACCEPTED"),
    providerMessage: z.string().trim().min(1),
    providerReference: z.string().trim().min(1),
    logId: z.string().cuid(),
    loggedAt: z.string().trim().min(1),
});

export type DummyEmailDeliveryRequest = z.infer<typeof dummyEmailDeliveryRequestSchema>;
export type DummySmsDeliveryRequest = z.infer<typeof dummySmsDeliveryRequestSchema>;
export type DummyDeliveryResponse = z.infer<typeof dummyDeliveryResponseSchema>;

export type DeliveryLogStatusValue = "accepted" | "skipped" | "failed";
export type WorkflowReportChannel = "email" | "sms";
export type WorkflowReportBooleanFilter = "all" | "true" | "false";

export const workflowReportFiltersSchema = z.object({
    workflowId: z.string().cuid().optional(),
    channel: z.enum(["all", "email", "sms"]).default("all"),
    status: z.enum(["all", "accepted", "skipped", "failed"]).default("all"),
    isTestRun: z.enum(["all", "true", "false"]).default("all"),
    isDemo: z.enum(["all", "true", "false"]).default("all"),
    dateFrom: z.string().trim().optional(),
    dateTo: z.string().trim().optional(),
});

export type WorkflowReportFilters = z.infer<typeof workflowReportFiltersSchema>;

export type WorkflowReportLogRow = {
    id: string;
    channel: WorkflowReportChannel;
    workflowId: string;
    workflowName: string;
    workflowRunId: string;
    workflowRunStepId: string | null;
    communicationRunId: string | null;
    templateId: string | null;
    customerId: string;
    customerUid: string;
    recipient: string | null;
    status: DeliveryLogStatusValue;
    isTestRun: boolean;
    isDemo: boolean;
    providerMode: "DUMMY";
    createdAt: Date;
};

export type WorkflowReportRunSummary = {
    workflowRunId: string;
    workflowId: string;
    workflowName: string;
    totalLogs: number;
    totalCustomers: number;
    emailAccepted: number;
    emailSkipped: number;
    emailFailed: number;
    smsAccepted: number;
    smsSkipped: number;
    smsFailed: number;
    isTestRun: boolean;
    isDemo: boolean;
    startedAt: Date;
};

export type WorkflowReportSummary = {
    totalLogs: number;
    totalCustomers: number;
    emailAccepted: number;
    emailSkipped: number;
    emailFailed: number;
    smsAccepted: number;
    smsSkipped: number;
    smsFailed: number;
};

export type WorkflowReportData = {
    filters: WorkflowReportFilters;
    rows: WorkflowReportLogRow[];
    runSummaries: WorkflowReportRunSummary[];
    summary: WorkflowReportSummary;
};

function createProviderReference(channel: WorkflowReportChannel, workflowRunId: string, customerUid: string) {
    const channelPrefix = channel === "email" ? "EML" : "SMS";
    return `${channelPrefix}-${workflowRunId.slice(-6).toUpperCase()}-${customerUid.slice(-6).toUpperCase()}`;
}

function toAcceptedResponse(logId: string, providerReference: string, createdAt: Date): DummyDeliveryResponse {
    return {
        accepted: true,
        status: "ACCEPTED",
        providerMessage: "Dummy delivery accepted. No live provider was contacted.",
        providerReference,
        logId,
        loggedAt: createdAt.toISOString(),
    };
}

function toJsonValue(value: unknown): Prisma.InputJsonValue | undefined {
    if (value === null || value === undefined) {
        return undefined;
    }

    return value as Prisma.InputJsonValue;
}

type DeliveryLogContext = {
    workflowId: string;
    workflowRunId: string;
    workflowRunStepId?: string | null;
    communicationRunId?: string | null;
    templateId?: string | null;
    customerId: string;
    customerUid: string;
    recipient?: string | null;
    isTestRun: boolean;
    isDemo: boolean;
    statementPeriod: {
        from: string;
        to: string;
    };
    artifactFileNodeId?: string | null;
    statementLink: string;
};

type DummyEmailSkipInput = DeliveryLogContext & {
    reason: string;
};

type DummySmsSkipInput = DeliveryLogContext & {
    reason: string;
};

type DummyEmailFailureInput = DeliveryLogContext & {
    subject?: string | null;
    html?: string | null;
    errorMessage: string;
};

type DummySmsFailureInput = DeliveryLogContext & {
    body?: string | null;
    errorMessage: string;
};

export async function recordDummyEmailDelivery(rawInput: unknown): Promise<DummyDeliveryResponse> {
    const input = dummyEmailDeliveryRequestSchema.parse(rawInput);
    const providerReference = createProviderReference("email", input.workflowRunId, input.customerUid);
    const created = await prisma.emailLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient,
            status: "ACCEPTED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                workflowId: input.workflowId,
                workflowRunId: input.workflowRunId,
                workflowRunStepId: input.workflowRunStepId ?? null,
                communicationRunId: input.communicationRunId ?? null,
                templateId: input.templateId ?? null,
                customerId: input.customerId,
                customerUid: input.customerUid,
                recipient: input.recipient,
                isTestRun: input.isTestRun,
                isDemo: input.isDemo,
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            renderedPayload: toJsonValue({
                subject: input.subject,
                html: input.html,
            }),
            responsePayload: toJsonValue({
                accepted: true,
                providerMessage: "Dummy delivery accepted. No live provider was contacted.",
                providerReference,
            }),
        },
        select: {
            id: true,
            createdAt: true,
        },
    });

    return toAcceptedResponse(created.id, providerReference, created.createdAt);
}

export async function recordDummySmsDelivery(rawInput: unknown): Promise<DummyDeliveryResponse> {
    const input = dummySmsDeliveryRequestSchema.parse(rawInput);
    const providerReference = createProviderReference("sms", input.workflowRunId, input.customerUid);
    const created = await prisma.smsLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient,
            status: "ACCEPTED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                workflowId: input.workflowId,
                workflowRunId: input.workflowRunId,
                workflowRunStepId: input.workflowRunStepId ?? null,
                communicationRunId: input.communicationRunId ?? null,
                templateId: input.templateId ?? null,
                customerId: input.customerId,
                customerUid: input.customerUid,
                recipient: input.recipient,
                isTestRun: input.isTestRun,
                isDemo: input.isDemo,
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            renderedPayload: toJsonValue({
                body: input.body,
            }),
            responsePayload: toJsonValue({
                accepted: true,
                providerMessage: "Dummy delivery accepted. No live provider was contacted.",
                providerReference,
            }),
        },
        select: {
            id: true,
            createdAt: true,
        },
    });

    return toAcceptedResponse(created.id, providerReference, created.createdAt);
}

export async function recordSkippedEmailLog(input: DummyEmailSkipInput) {
    return prisma.emailLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient ?? null,
            status: "SKIPPED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            errorPayload: toJsonValue({
                reason: input.reason,
            }),
        },
        select: {
            id: true,
        },
    });
}

export async function recordSkippedSmsLog(input: DummySmsSkipInput) {
    return prisma.smsLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient ?? null,
            status: "SKIPPED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            errorPayload: toJsonValue({
                reason: input.reason,
            }),
        },
        select: {
            id: true,
        },
    });
}

export async function recordFailedEmailLog(input: DummyEmailFailureInput) {
    return prisma.emailLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient ?? null,
            status: "FAILED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            renderedPayload: toJsonValue({
                subject: input.subject ?? null,
                html: input.html ?? null,
            }),
            errorPayload: toJsonValue({
                message: input.errorMessage,
            }),
        },
        select: {
            id: true,
        },
    });
}

export async function recordFailedSmsLog(input: DummySmsFailureInput) {
    return prisma.smsLog.create({
        data: {
            workflowId: input.workflowId,
            workflowRunId: input.workflowRunId,
            workflowRunStepId: input.workflowRunStepId ?? null,
            communicationRunId: input.communicationRunId ?? null,
            templateId: input.templateId ?? null,
            customerId: input.customerId,
            customerUid: input.customerUid,
            recipient: input.recipient ?? null,
            status: "FAILED",
            isTestRun: input.isTestRun,
            isDemo: input.isDemo,
            providerMode: "DUMMY",
            requestPayload: toJsonValue({
                statementPeriod: input.statementPeriod,
                artifactFileNodeId: input.artifactFileNodeId ?? null,
                statementLink: input.statementLink,
            }),
            renderedPayload: toJsonValue({
                body: input.body ?? null,
            }),
            errorPayload: toJsonValue({
                message: input.errorMessage,
            }),
        },
        select: {
            id: true,
        },
    });
}

function makeEmptySummary(): WorkflowReportSummary {
    return {
        totalLogs: 0,
        totalCustomers: 0,
        emailAccepted: 0,
        emailSkipped: 0,
        emailFailed: 0,
        smsAccepted: 0,
        smsSkipped: 0,
        smsFailed: 0,
    };
}

export function aggregateWorkflowReportRows(rows: WorkflowReportLogRow[]): Pick<WorkflowReportData, "summary" | "runSummaries"> {
    const summary = makeEmptySummary();
    const uniqueCustomers = new Set<string>();
    const runMap = new Map<string, WorkflowReportRunSummary & { customerIds: Set<string> }>();

    for (const row of rows) {
        summary.totalLogs += 1;
        uniqueCustomers.add(row.customerId);

        if (row.channel === "email") {
            if (row.status === "accepted") {
                summary.emailAccepted += 1;
            } else if (row.status === "skipped") {
                summary.emailSkipped += 1;
            } else {
                summary.emailFailed += 1;
            }
        } else if (row.status === "accepted") {
            summary.smsAccepted += 1;
        } else if (row.status === "skipped") {
            summary.smsSkipped += 1;
        } else {
            summary.smsFailed += 1;
        }

        const runKey = row.workflowRunId;
        let runSummary = runMap.get(runKey);
        if (!runSummary) {
            runSummary = {
                workflowRunId: row.workflowRunId,
                workflowId: row.workflowId,
                workflowName: row.workflowName,
                totalLogs: 0,
                totalCustomers: 0,
                emailAccepted: 0,
                emailSkipped: 0,
                emailFailed: 0,
                smsAccepted: 0,
                smsSkipped: 0,
                smsFailed: 0,
                isTestRun: row.isTestRun,
                isDemo: row.isDemo,
                startedAt: row.createdAt,
                customerIds: new Set<string>(),
            };
            runMap.set(runKey, runSummary);
        }

        runSummary.totalLogs += 1;
        runSummary.customerIds.add(row.customerId);
        if (row.createdAt < runSummary.startedAt) {
            runSummary.startedAt = row.createdAt;
        }

        if (row.channel === "email") {
            if (row.status === "accepted") {
                runSummary.emailAccepted += 1;
            } else if (row.status === "skipped") {
                runSummary.emailSkipped += 1;
            } else {
                runSummary.emailFailed += 1;
            }
        } else if (row.status === "accepted") {
            runSummary.smsAccepted += 1;
        } else if (row.status === "skipped") {
            runSummary.smsSkipped += 1;
        } else {
            runSummary.smsFailed += 1;
        }
    }

    summary.totalCustomers = uniqueCustomers.size;

    const runSummaries = [...runMap.values()]
        .map(({ customerIds, ...runSummary }) => ({
            ...runSummary,
            totalCustomers: customerIds.size,
        }))
        .sort((left, right) => right.startedAt.getTime() - left.startedAt.getTime());

    return {
        summary,
        runSummaries,
    };
}
