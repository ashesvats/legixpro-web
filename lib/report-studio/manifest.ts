/**
 * Report Studio — manifest (report.json) read/write (WP1).
 *
 * Central per-report config (see docs/REPORT_STUDIO_PLAN.md §6). Reads are
 * lenient: a missing or invalid report.json resolves to `null` rather than
 * throwing, so callers (e.g. getReportTree) can degrade gracefully. Writes
 * are strict: the manifest must already satisfy `ReportManifestSchema`.
 */

import { readFile, stat, writeFile } from "node:fs/promises"
import { MANIFEST_FILE, ReportManifestSchema, type ReportManifest } from "@/lib/report-studio/contract"
import { resolveReportPath } from "@/lib/report-studio/paths"

/** Read and validate a report's report.json. Returns null on missing/invalid. */
export async function readManifest(reportId: string): Promise<ReportManifest | null> {
  const manifestPath = resolveReportPath(reportId, MANIFEST_FILE)

  let raw: string
  try {
    raw = await readFile(manifestPath, "utf8")
  } catch {
    return null
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(raw)
  } catch {
    return null
  }

  const result = ReportManifestSchema.safeParse(parsedJson)
  return result.success ? result.data : null
}

/** Validate and write a report's report.json (pretty-printed), stamping updatedAt. */
export async function writeManifest(reportId: string, manifest: ReportManifest): Promise<ReportManifest> {
  const manifestPath = resolveReportPath(reportId, MANIFEST_FILE)

  const existing = await readManifest(reportId)
  const now = new Date().toISOString()

  const toValidate: ReportManifest = {
    ...manifest,
    createdAt: manifest.createdAt ?? existing?.createdAt ?? now,
    updatedAt: now,
  }

  const validated = ReportManifestSchema.parse(toValidate)
  await writeFile(manifestPath, JSON.stringify(validated, null, 2) + "\n", "utf8")
  return validated
}

/** True if a report's manifest exists on disk (regardless of validity). */
export async function manifestExists(reportId: string): Promise<boolean> {
  const manifestPath = resolveReportPath(reportId, MANIFEST_FILE)
  try {
    await stat(manifestPath)
    return true
  } catch {
    return false
  }
}
