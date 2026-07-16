/**
 * Report Studio — library (WP1).
 *
 * Scans `public/reports/` for report folders, creates new report scaffolds,
 * and deletes whole reports. This is the module backing the Library page's
 * "list reports" / "new report" / "delete report" actions.
 */

import { mkdir, readdir, rm } from "node:fs/promises"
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

  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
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
  if (name.length === 0) {
    throw new LibraryError("Report name is required.")
  }

  const candidateId = input.id?.trim() || slugify(name)
  const idResult = ReportIdSchema.safeParse(candidateId)
  if (!idResult.success) {
    throw new LibraryError(idResult.error.issues[0]?.message ?? "Invalid report id.")
  }
  const id = idResult.data

  const reportRoot = resolveReportRoot(id)
  const existingDirs = await listReportDirNames()
  if (existingDirs.includes(id)) {
    throw new LibraryError(`A report with id "${id}" already exists.`)
  }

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
