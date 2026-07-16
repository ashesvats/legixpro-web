"use server"

/**
 * Report Studio — server actions (API surface).
 *
 * WP1 implementation: every action authorizes through `requireAccessPolicy`
 * (see lib/auth.ts) — readers against `reportStudioRead`, mutators against
 * `reportStudioWrite` — then validates its input with the frozen contract Zod
 * schemas and delegates to the WP1 service layer:
 *   - lib/report-studio/paths.ts    — path-safety guard
 *   - lib/report-studio/fs-service.ts — tree / read / write / create / rename / delete
 *   - lib/report-studio/manifest.ts   — report.json read/write
 *   - lib/report-studio/library.ts    — list / create / delete whole reports
 *
 * Signatures are FROZEN (Phase 0 contract) — do not change them here.
 */

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireAccessPolicy } from "@/lib/auth"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import {
  CreateNodeRequestSchema,
  DeleteNodeRequestSchema,
  ReadFileRequestSchema,
  RenameNodeRequestSchema,
  ReportIdSchema,
  ReportManifestSchema,
  WriteFileRequestSchema,
  type CreateNodeRequest,
  type DeleteNodeRequest,
  type GetTreeResponse,
  type MutationResult,
  type ReadFileRequest,
  type ReadFileResponse,
  type RenameNodeRequest,
  type ReportManifest,
  type ReportSummary,
  type ReportTemplateSummary,
  type WriteFileRequest,
} from "@/lib/report-studio/contract"
import {
  buildFileTree,
  createReportNode as createNodeOnDisk,
  deleteReportNode as deleteNodeOnDisk,
  readReportFileContent,
  renameReportNode as renameNodeOnDisk,
  writeReportFileContent,
} from "@/lib/report-studio/fs-service"
import { readManifest, writeManifest } from "@/lib/report-studio/manifest"
import { createReportScaffold, deleteReportById, listReportSummaries } from "@/lib/report-studio/library"
import {
  createReportFromTemplate as createReportFromTemplateOnDisk,
  listReportTemplateSummaries,
} from "@/lib/report-studio/templates"

const createReportInputSchema = z.object({
  name: z.string().trim().min(1, "Report name is required.").max(160, "Report name is too long."),
  id: ReportIdSchema.optional(),
})

const createFromTemplateInputSchema = createReportInputSchema.extend({
  templateId: ReportIdSchema,
})

function toMutationError(error: unknown, fallbackMessage: string): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallbackMessage
}

/* ----- Library ----- */

export async function listReports(): Promise<ReportSummary[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioRead)
  return listReportSummaries()
}

export async function createReport(input: {
  name: string
  id?: string
}): Promise<MutationResult & { id?: string }> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = createReportInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid report input." }
  }

  try {
    const { id } = await createReportScaffold(parsed.data)
    revalidatePath("/report-studio")
    return { ok: true, id }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to create report.") }
  }
}

/** Starter templates offered on the "New report" screen. */
export async function listReportTemplates(): Promise<ReportTemplateSummary[]> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioRead)
  return listReportTemplateSummaries()
}

/** Create a report by copying a starter template. */
export async function createReportFromTemplate(input: {
  templateId: string
  name: string
  id?: string
}): Promise<MutationResult & { id?: string }> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = createFromTemplateInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid report input." }
  }

  try {
    const { id } = await createReportFromTemplateOnDisk(parsed.data)
    revalidatePath("/report-studio")
    return { ok: true, id }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to create report from template.") }
  }
}

export async function deleteReport(reportId: string): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = ReportIdSchema.safeParse(reportId)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid report id." }
  }

  try {
    await deleteReportById(parsed.data)
    revalidatePath("/report-studio")
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to delete report.") }
  }
}

/* ----- Tree + files ----- */

export async function getReportTree(reportId: string): Promise<GetTreeResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioRead)

  const parsed = ReportIdSchema.safeParse(reportId)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid report id.")
  }

  const [root, manifest] = await Promise.all([
    buildFileTree(parsed.data),
    readManifest(parsed.data),
  ])

  return { reportId: parsed.data, root, manifest }
}

export async function readReportFile(req: ReadFileRequest): Promise<ReadFileResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioRead)

  const parsed = ReadFileRequestSchema.safeParse(req)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid read request.")
  }

  return readReportFileContent(parsed.data.reportId, parsed.data.path)
}

export async function writeReportFile(req: WriteFileRequest): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = WriteFileRequestSchema.safeParse(req)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid write request." }
  }

  try {
    await writeReportFileContent(parsed.data.reportId, parsed.data.path, parsed.data.content)
    revalidatePath(`/report-studio/${parsed.data.reportId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to write file.") }
  }
}

export async function createReportNode(req: CreateNodeRequest): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = CreateNodeRequestSchema.safeParse(req)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid create request." }
  }

  try {
    await createNodeOnDisk(parsed.data.reportId, parsed.data.path, parsed.data.kind, parsed.data.content)
    revalidatePath(`/report-studio/${parsed.data.reportId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to create item.") }
  }
}

export async function renameReportNode(req: RenameNodeRequest): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = RenameNodeRequestSchema.safeParse(req)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid rename request." }
  }

  try {
    await renameNodeOnDisk(parsed.data.reportId, parsed.data.from, parsed.data.to)
    revalidatePath(`/report-studio/${parsed.data.reportId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to rename item.") }
  }
}

export async function deleteReportNode(req: DeleteNodeRequest): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const parsed = DeleteNodeRequestSchema.safeParse(req)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid delete request." }
  }

  try {
    await deleteNodeOnDisk(parsed.data.reportId, parsed.data.path)
    revalidatePath(`/report-studio/${parsed.data.reportId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to delete item.") }
  }
}

/* ----- Manifest ----- */

export async function getReportManifest(reportId: string): Promise<ReportManifest | null> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioRead)

  const parsed = ReportIdSchema.safeParse(reportId)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid report id.")
  }

  return readManifest(parsed.data)
}

export async function saveReportManifest(
  reportId: string,
  manifest: ReportManifest
): Promise<MutationResult> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  const idParsed = ReportIdSchema.safeParse(reportId)
  if (!idParsed.success) {
    return { ok: false, error: idParsed.error.issues[0]?.message ?? "Invalid report id." }
  }

  const manifestParsed = ReportManifestSchema.safeParse(manifest)
  if (!manifestParsed.success) {
    return { ok: false, error: manifestParsed.error.issues[0]?.message ?? "Invalid manifest." }
  }

  try {
    await writeManifest(idParsed.data, manifestParsed.data)
    revalidatePath(`/report-studio/${idParsed.data}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: toMutationError(error, "Failed to save manifest.") }
  }
}
