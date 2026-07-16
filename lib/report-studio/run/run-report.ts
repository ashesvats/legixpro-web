import { createHash, randomUUID } from "node:crypto"
import { PDFDocument } from "pdf-lib"
import type {
  ReportRunArtifact,
  ReportRunErrorStage,
  RunReportResult,
} from "@/lib/report-studio/contract"
import { generateReportPdf } from "@/lib/report-studio/pdf/generate"
import { loadReportData, loadReportManifest } from "@/lib/report-studio/render/render"
import { reportRunDatabaseHook } from "@/lib/report-studio/run/database-hook"
import type {
  ReportRunFailedContext,
  ReportRunHook,
  ReportRunLifecycleContext,
  ReportRunSucceededContext,
} from "@/lib/report-studio/run/lifecycle"
import {
  removeReportArtifact,
  storeReportPdf,
} from "@/lib/report-studio/run/output-storage"

class CriticalHookError extends Error {
  constructor(
    readonly hookName: string,
    readonly causeValue: unknown
  ) {
    super(`Critical report hook "${hookName}" failed: ${errorMessage(causeValue)}`)
    this.name = "CriticalHookError"
  }
}

export interface RunReportInput {
  reportId: string
  /** Resolved data supplied by today's API or a future provider. */
  data?: unknown
  /** Original caller/business input, persisted independently for audit. */
  requestInput?: unknown
  actorUserId?: string
  /** Additional lifecycle extensions; the database recorder always runs. */
  hooks?: ReportRunHook[]
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function elapsed(startedAt: Date, completedAt: Date): number {
  return Math.max(0, completedAt.getTime() - startedAt.getTime())
}

function definitionHash(manifest: unknown): string {
  return createHash("sha256").update(JSON.stringify(manifest)).digest("hex")
}

async function invokeHooks<K extends "onRunStarted" | "onRunSucceeded" | "onRunFailed">(
  hooks: ReportRunHook[],
  event: K,
  context: Parameters<NonNullable<ReportRunHook[K]>>[0],
  warnings: string[]
): Promise<void> {
  for (const hook of hooks) {
    const handler = hook[event] as ((value: typeof context) => Promise<void>) | undefined
    if (!handler) continue
    try {
      await handler(context)
    } catch (error) {
      if (hook.critical) throw new CriticalHookError(hook.name, error)
      warnings.push(`Hook "${hook.name}" ${event} failed: ${errorMessage(error)}`)
    }
  }
}

function failureResult(input: {
  runId: string
  reportId: string
  startedAt: Date
  completedAt: Date
  warnings: string[]
  stage: ReportRunErrorStage
  code: string
  message: string
}): RunReportResult {
  return {
    runId: input.runId,
    reportId: input.reportId,
    status: "FAILED",
    startedAt: input.startedAt.toISOString(),
    completedAt: input.completedAt.toISOString(),
    durationMs: elapsed(input.startedAt, input.completedAt),
    artifact: null,
    warnings: input.warnings,
    error: { stage: input.stage, code: input.code, message: input.message },
  }
}

/** Stable, central orchestration boundary for every Report Studio execution. */
export async function runReport(input: RunReportInput): Promise<RunReportResult> {
  const runId = randomUUID()
  const startedAt = new Date()
  const warnings: string[] = []
  const hooks = [reportRunDatabaseHook, ...(input.hooks ?? [])]
  const startContext: ReportRunLifecycleContext = {
    runId,
    reportId: input.reportId,
    actorUserId: input.actorUserId,
    requestInput: input.requestInput,
    startedAt,
  }

  try {
    await invokeHooks(hooks, "onRunStarted", startContext, warnings)
  } catch (error) {
    const completedAt = new Date()
    return failureResult({
      runId,
      reportId: input.reportId,
      startedAt,
      completedAt,
      warnings,
      stage: "AUDIT_START",
      code: "REPORT_RUN_AUDIT_START_FAILED",
      message: errorMessage(error),
    })
  }

  let manifest: Awaited<ReturnType<typeof loadReportManifest>> | undefined
  let resolvedData: unknown
  let hash: string | undefined

  async function fail(
    stage: ReportRunErrorStage,
    code: string,
    error: unknown,
    details?: unknown
  ): Promise<RunReportResult> {
    const completedAt = new Date()
    const context: ReportRunFailedContext = {
      ...startContext,
      manifest,
      resolvedData,
      definitionHash: hash,
      completedAt,
      durationMs: elapsed(startedAt, completedAt),
      warnings,
      error: { stage, code, message: errorMessage(error), details },
    }
    try {
      await invokeHooks(hooks, "onRunFailed", context, warnings)
    } catch (auditError) {
      warnings.push(`Failure audit could not be finalized: ${errorMessage(auditError)}`)
    }
    return failureResult({
      runId,
      reportId: input.reportId,
      startedAt,
      completedAt,
      warnings,
      stage,
      code,
      message: errorMessage(error),
    })
  }

  try {
    manifest = await loadReportManifest(input.reportId)
    hash = definitionHash(manifest)
  } catch (error) {
    return fail("MANIFEST", "REPORT_MANIFEST_INVALID", error)
  }

  try {
    resolvedData = input.data !== undefined
      ? input.data
      : await loadReportData(input.reportId, manifest)
  } catch (error) {
    return fail("DATA", "REPORT_DATA_INVALID", error)
  }

  let pdf: Buffer
  try {
    const generated = await generateReportPdf(input.reportId, resolvedData)
    pdf = generated.pdf
    warnings.push(...generated.warnings)
  } catch (error) {
    const stage: ReportRunErrorStage = /render|template/i.test(errorMessage(error)) ? "RENDER" : "PDF"
    return fail(stage, stage === "RENDER" ? "REPORT_RENDER_FAILED" : "REPORT_PDF_FAILED", error)
  }

  let pageCount: number
  try {
    const document = await PDFDocument.load(pdf)
    pageCount = document.getPageCount()
  } catch (error) {
    return fail("PDF", "REPORT_PDF_METADATA_FAILED", error)
  }

  let stored: Awaited<ReturnType<typeof storeReportPdf>>
  try {
    stored = await storeReportPdf({
      pdf,
      output: manifest.output,
      reportId: input.reportId,
      runId,
      now: startedAt,
    })
  } catch (error) {
    return fail("STORE", "REPORT_PDF_STORE_FAILED", error)
  }

  const encodedStoragePath = stored.storagePath.split("/").map(encodeURIComponent).join("/")
  const artifact: ReportRunArtifact = {
    absolutePath: stored.absolutePath,
    storagePath: stored.storagePath,
    relativePath: stored.storagePath,
    directory: stored.directory,
    fileName: stored.fileName,
    generatedPath: `/PDF/${encodedStoragePath}`,
    downloadPath: `/api/report-runs/${encodeURIComponent(runId)}/pdf`,
    mimeType: "application/pdf",
    sizeBytes: pdf.byteLength,
    checksum: createHash("sha256").update(pdf).digest("hex"),
    pageCount,
  }

  const completedAt = new Date()
  const successContext: ReportRunSucceededContext = {
    ...startContext,
    manifest,
    resolvedData,
    definitionHash: hash,
    artifact,
    warnings,
    completedAt,
    durationMs: elapsed(startedAt, completedAt),
  }

  try {
    await invokeHooks(hooks, "onRunSucceeded", successContext, warnings)
  } catch (error) {
    // The database and filesystem cannot share a transaction. A failed
    // critical finalizer changes the outcome and compensates the published
    // artifact before recording FAILED.
    try {
      await removeReportArtifact(stored.storagePath)
    } catch (cleanupError) {
      warnings.push(`Artifact cleanup failed after audit failure: ${errorMessage(cleanupError)}`)
    }
    return fail("AUDIT_FINALIZE", "REPORT_RUN_AUDIT_FINALIZE_FAILED", error, {
      storagePath: stored.storagePath,
    })
  }

  return {
    runId,
    reportId: input.reportId,
    status: "SUCCEEDED",
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs: elapsed(startedAt, completedAt),
    artifact,
    warnings,
    error: null,
  }
}
