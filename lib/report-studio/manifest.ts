/**
 * Report Studio — manifest (report.json) read/write (WP1).
 *
 * Central per-report config (see docs/REPORT_STUDIO_PLAN.md §6). Reads are
 * lenient: a missing or invalid report.json resolves to `null` rather than
 * throwing, so callers (e.g. getReportTree) can degrade gracefully. Writes
 * are strict: the manifest must already satisfy `ReportManifestSchema`.
 *
 * Reports and starter templates share this module — `kind` selects the root.
 */

import { readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  MANIFEST_FILE,
  ReportManifestSchema,
  type DefinitionKind,
  type ReportManifest,
} from "@/lib/report-studio/contract"
import { resolveDefinitionPath, resolveDefinitionRoot } from "@/lib/report-studio/paths"

/** Parse manifest JSON text. Returns null on unreadable/invalid input. */
function parseManifest(raw: string): ReportManifest | null {
  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(raw)
  } catch {
    return null
  }

  const result = ReportManifestSchema.safeParse(parsedJson)
  return result.success ? result.data : null
}

/** Read and validate a definition's report.json. Returns null on missing/invalid. */
export async function readDefinitionManifest(
  kind: DefinitionKind,
  id: string
): Promise<ReportManifest | null> {
  const manifestPath = resolveDefinitionPath(kind, id, MANIFEST_FILE)

  let raw: string
  try {
    raw = await readFile(manifestPath, "utf8")
  } catch {
    return null
  }

  return parseManifest(raw)
}

/** Read and validate a report's report.json. Returns null on missing/invalid. */
export async function readManifest(reportId: string): Promise<ReportManifest | null> {
  return readDefinitionManifest("report", reportId)
}

/**
 * Validate and write a manifest into an arbitrary definition folder, stamping
 * timestamps. Used when publishing a staged copy/import, which has no id-scoped
 * folder yet — every other caller should prefer `writeManifest`.
 */
export async function writeManifestToRoot(
  rootPath: string,
  manifest: ReportManifest,
  existing?: ReportManifest | null
): Promise<ReportManifest> {
  const now = new Date().toISOString()

  const validated = ReportManifestSchema.parse({
    ...manifest,
    createdAt: manifest.createdAt ?? existing?.createdAt ?? now,
    updatedAt: now,
  })

  await writeFile(
    path.join(rootPath, MANIFEST_FILE),
    JSON.stringify(validated, null, 2) + "\n",
    "utf8"
  )
  return validated
}

/** Validate and write a definition's report.json (pretty-printed), stamping updatedAt. */
export async function writeDefinitionManifest(
  kind: DefinitionKind,
  id: string,
  manifest: ReportManifest
): Promise<ReportManifest> {
  const existing = await readDefinitionManifest(kind, id)
  return writeManifestToRoot(resolveDefinitionRoot(kind, id), manifest, existing)
}

/** Validate and write a report's report.json (pretty-printed), stamping updatedAt. */
export async function writeManifest(
  reportId: string,
  manifest: ReportManifest
): Promise<ReportManifest> {
  return writeDefinitionManifest("report", reportId, manifest)
}

/** True if a report's manifest exists on disk (regardless of validity). */
export async function manifestExists(reportId: string): Promise<boolean> {
  const manifestPath = resolveDefinitionPath("report", reportId, MANIFEST_FILE)
  try {
    await stat(manifestPath)
    return true
  } catch {
    return false
  }
}
