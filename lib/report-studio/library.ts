/**
 * Report Studio — library (WP1).
 *
 * Scans `public/reports/` for report folders, creates new report scaffolds,
 * and deletes whole reports. This is the module backing the Library page's
 * "list reports" / "new report" / "delete report" actions.
 *
 * A report can be materialized from three sources — a blank scaffold (here),
 * a starter template (`templates.ts`), or an uploaded archive (`archive.ts`) —
 * and all three claim their id through `resolveNewReportId` so the "never
 * overwrite an existing report" rule has exactly one implementation.
 */

import { randomUUID } from "node:crypto"
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises"
import path from "node:path"
import {
  DEFAULT_DATA_FILE,
  DEFAULT_MAIN_FILE,
  DEFAULT_FILE_NAME_TEMPLATE,
  DEFAULT_OUTPUT_DIRECTORY,
  DEFAULT_STYLES_FILE,
  ReportIdSchema,
  type ReportManifest,
  type ReportSummary,
} from "@/lib/report-studio/contract"
import { reportsRootDir, resolveReportRoot } from "@/lib/report-studio/paths"
import { writeReportFileContent } from "@/lib/report-studio/fs-service"
import { readManifest, writeManifest } from "@/lib/report-studio/manifest"

export class LibraryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "LibraryError"
  }
}

/** Turn an arbitrary report name into a kebab-case id matching ReportIdSchema. */
function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug.length > 0 ? slug : `report-${Date.now()}`
}

async function listReportDirNames(): Promise<string[]> {
  const root = reportsRootDir()

  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    // public/reports/ doesn't exist yet — no reports.
    return []
  }

  // Only well-formed ids are reports. This also hides the `.staging-*` dirs
  // used to publish a template copy / import atomically — without it they
  // would surface in the Library as reports with an invalid manifest.
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => ReportIdSchema.safeParse(name).success)
}

/**
 * Create an empty staging folder on the SAME filesystem as `public/reports`,
 * so `publishStagedReport` can finish with an atomic rename. (A staging dir in
 * the OS temp folder would risk a cross-device rename — EXDEV — and force a
 * non-atomic copy.) The leading dot keeps it out of `listReportDirNames`.
 */
async function createStagingDir(): Promise<string> {
  const stagingPath = path.join(reportsRootDir(), `.staging-${randomUUID()}`)
  await mkdir(stagingPath, { recursive: true })
  return stagingPath
}

/**
 * Move a fully-built staging folder into place as `reportId`.
 *
 * Publication is the last step of every materialize path so a failure midway
 * through building the folder never leaves a half-written report in the
 * Library — the same compensation shape `runReport()` uses for artifacts.
 * `rename` fails rather than overwriting if the target appeared in the
 * meantime (the id was checked earlier, but not held).
 */
async function publishStagedReport(stagedPath: string, reportId: string): Promise<void> {
  const reportRoot = resolveReportRoot(reportId)

  try {
    await stat(reportRoot)
    throw new LibraryError(`A report with id "${reportId}" already exists.`)
  } catch (error) {
    if (error instanceof LibraryError) throw error
    // ENOENT is the expected path — the target is free.
  }

  await rename(stagedPath, reportRoot)
}

/**
 * Build a report folder in staging, then publish it atomically. `build`
 * receives the staging path and writes the complete report into it; if it
 * throws, staging is removed and no report is created.
 */
export async function materializeReport(
  reportId: string,
  build: (stagingPath: string) => Promise<void>
): Promise<void> {
  const stagingPath = await createStagingDir()

  try {
    await build(stagingPath)
    await publishStagedReport(stagingPath, reportId)
  } catch (error) {
    await rm(stagingPath, { recursive: true, force: true })
    throw error
  }
}

/**
 * Validate + claim an id for a report that does not exist yet. Callers pass a
 * display name (slugified as a fallback) and optionally an explicit id.
 *
 * Throws if the id is malformed or already taken — deliberately, rather than
 * suffixing: an existing report's folder must never be silently replaced by a
 * template copy or an import. The caller surfaces the error and the author
 * picks a different id.
 */
export async function resolveNewReportId(input: { name: string; id?: string }): Promise<string> {
  const name = input.name.trim()
  if (name.length === 0) {
    throw new LibraryError("Report name is required.")
  }

  const candidateId = input.id?.trim() || slugify(name)
  const idResult = ReportIdSchema.safeParse(candidateId)
  if (!idResult.success) {
    throw new LibraryError(idResult.error.issues[0]?.message ?? "Invalid report id.")
  }
  const id = idResult.data

  const existingDirs = await listReportDirNames()
  if (existingDirs.includes(id)) {
    throw new LibraryError(`A report with id "${id}" already exists.`)
  }

  return id
}

/** List all reports for the Library page. */
export async function listReportSummaries(): Promise<ReportSummary[]> {
  const dirNames = await listReportDirNames()

  const summaries: ReportSummary[] = []
  for (const id of dirNames) {
    const manifest = await readManifest(id)
    summaries.push({
      id,
      name: manifest?.name ?? id,
      updatedAt: manifest?.updatedAt,
      valid: manifest !== null,
    })
  }

  summaries.sort((a, b) => a.name.localeCompare(b.name))
  return summaries
}

/** Create a new report scaffold: folder + minimal report.json / main.njk / data.json. */
export async function createReportScaffold(input: {
  name: string
  id?: string
}): Promise<{ id: string }> {
  const name = input.name.trim()
  const id = await resolveNewReportId(input)
  const reportRoot = resolveReportRoot(id)

  await mkdir(reportRoot, { recursive: true })

  const manifest: ReportManifest = {
    id,
    name,
    main: DEFAULT_MAIN_FILE,
    styles: DEFAULT_STYLES_FILE,
    data: DEFAULT_DATA_FILE,
    pagination: {
      enabled: true,
      format: "A4",
      orientation: "portrait",
      margins: "20mm",
      footer: "Page {page} of {pages}",
    },
    output: {
      directory: DEFAULT_OUTPUT_DIRECTORY,
      fileNameTemplate: DEFAULT_FILE_NAME_TEMPLATE,
      collision: "suffix",
    },
  }
  await writeManifest(id, manifest)

  // Self-contained starter template — no external layout to resolve, so a new
  // report renders/previews immediately.
  await writeReportFileContent(
    id,
    DEFAULT_MAIN_FILE,
    `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <link rel="stylesheet" href="${DEFAULT_STYLES_FILE}" />
  </head>
  <body>
    <h1>${name}</h1>
    <p>Start editing <code>${DEFAULT_MAIN_FILE}</code>. Data comes from <code>${DEFAULT_DATA_FILE}</code>.</p>
  </body>
</html>
`
  )
  await writeReportFileContent(id, DEFAULT_DATA_FILE, "{}\n")
  await writeReportFileContent(id, DEFAULT_STYLES_FILE, "body {\n  font-family: sans-serif;\n}\n")

  return { id }
}

/** Delete an entire report folder. */
export async function deleteReportById(reportId: string): Promise<void> {
  const idResult = ReportIdSchema.safeParse(reportId)
  if (!idResult.success) {
    throw new LibraryError(idResult.error.issues[0]?.message ?? "Invalid report id.")
  }

  const reportRoot = resolveReportRoot(idResult.data)
  await rm(reportRoot, { recursive: true, force: true })
}
