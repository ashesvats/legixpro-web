import { Prisma } from "@/lib/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import type {
  ReportRunFailedContext,
  ReportRunHook,
  ReportRunLifecycleContext,
  ReportRunSucceededContext,
} from "@/lib/report-studio/run/lifecycle"

function jsonValue(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === undefined || value === null) return Prisma.JsonNull
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

export const reportRunDatabaseHook: ReportRunHook = {
  name: "report-run-database-recorder",
  critical: true,

  async onRunStarted(context: ReportRunLifecycleContext): Promise<void> {
    await prisma.reportRun.create({
      data: {
        id: context.runId,
        reportId: context.reportId,
        status: "RUNNING",
        actorUserId: context.actorUserId,
        requestInput: context.requestInput === undefined ? undefined : jsonValue(context.requestInput),
        startedAt: context.startedAt,
      },
    })
  },

  async onRunSucceeded(context: ReportRunSucceededContext): Promise<void> {
    await prisma.reportRun.update({
      where: { id: context.runId },
      data: {
        status: "SUCCEEDED",
        resolvedDataSnapshot: jsonValue(context.resolvedData),
        manifestSnapshot: jsonValue(context.manifest),
        definitionHash: context.definitionHash,
        outputStoragePath: context.artifact.storagePath,
        outputFileName: context.artifact.fileName,
        outputMimeType: context.artifact.mimeType,
        outputSizeBytes: context.artifact.sizeBytes,
        outputChecksum: context.artifact.checksum,
        pageCount: context.artifact.pageCount,
        warnings: jsonValue(context.warnings),
        completedAt: context.completedAt,
        durationMs: context.durationMs,
      },
    })
  },

  async onRunFailed(context: ReportRunFailedContext): Promise<void> {
    await prisma.reportRun.update({
      where: { id: context.runId },
      data: {
        status: "FAILED",
        resolvedDataSnapshot: context.resolvedData === undefined ? undefined : jsonValue(context.resolvedData),
        manifestSnapshot: context.manifest === undefined ? undefined : jsonValue(context.manifest),
        definitionHash: context.definitionHash,
        outputStoragePath: null,
        outputFileName: null,
        outputMimeType: null,
        outputSizeBytes: null,
        outputChecksum: null,
        pageCount: null,
        warnings: jsonValue(context.warnings),
        errorStage: context.error.stage,
        errorCode: context.error.code,
        errorMessage: context.error.message,
        errorDetails: context.error.details === undefined ? undefined : jsonValue(context.error.details),
        completedAt: context.completedAt,
        durationMs: context.durationMs,
      },
    })
  },
}
