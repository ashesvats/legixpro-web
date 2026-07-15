/**
 * Report Studio — path-safety helpers (WP1).
 *
 * Every filesystem operation in `fs-service.ts`, `manifest.ts`, and
 * `library.ts` must resolve paths through this module. It is the single
 * place that turns a `reportId` + report-relative POSIX path into an
 * absolute filesystem path, rejecting anything that could escape the
 * report's own folder under `public/reports/<reportId>/`.
 *
 * The shared contract's `RelPath` / `ReportIdSchema` (see
 * `lib/report-studio/contract.ts`) already reject absolute paths, `..`
 * segments, and backslashes at the Zod layer. This module re-validates
 * (callers may not always go through Zod first) and adds a final
 * belt-and-braces containment check after resolving the absolute path.
 */

import path from "node:path"
import { REPORTS_ROOT, ReportIdSchema } from "@/lib/report-studio/contract"

export class PathSafetyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PathSafetyError"
  }
}

/** Absolute path to the `public/reports` root. */
export function reportsRootDir(): string {
  return path.join(process.cwd(), ...REPORTS_ROOT.split("/"))
}

/** Validate a report id against the frozen contract schema. */
export function assertValidReportId(reportId: string): string {
  const parsed = ReportIdSchema.safeParse(reportId)
  if (!parsed.success) {
    throw new PathSafetyError(parsed.error.issues[0]?.message ?? "Invalid report id.")
  }
  return parsed.data
}

/** Reject report-relative paths that could escape the report folder. */
export function assertSafeRelPath(relPath: string): string {
  if (!relPath || relPath.length === 0) {
    throw new PathSafetyError("Path is required.")
  }
  if (relPath.startsWith("/")) {
    throw new PathSafetyError("Path must be relative, not absolute.")
  }
  if (relPath.includes("\\")) {
    throw new PathSafetyError("Path must not contain backslashes.")
  }
  if (relPath.split("/").includes("..")) {
    throw new PathSafetyError("Path must not contain '..' segments.")
  }
  // Reject Windows-style drive letters / absolute paths (e.g. "C:/foo").
  if (/^[a-zA-Z]:/.test(relPath)) {
    throw new PathSafetyError("Path must not include a drive letter.")
  }
  return relPath
}

/** Absolute path to a report's root folder, e.g. public/reports/<reportId>/. */
export function resolveReportRoot(reportId: string): string {
  const safeId = assertValidReportId(reportId)
  return path.join(reportsRootDir(), safeId)
}

/**
 * Resolve a report-relative POSIX path to an absolute filesystem path,
 * guaranteeing the result stays inside the report's folder.
 */
export function resolveReportPath(reportId: string, relPath: string): string {
  const reportRoot = resolveReportRoot(reportId)
  const safeRelPath = assertSafeRelPath(relPath)

  const absolutePath = path.join(reportRoot, ...safeRelPath.split("/"))

  // Defense in depth: confirm the resolved path never escapes the report root.
  const normalizedRoot = path.resolve(reportRoot) + path.sep
  const normalizedTarget = path.resolve(absolutePath)
  if (normalizedTarget + path.sep !== normalizedRoot && !normalizedTarget.startsWith(normalizedRoot)) {
    throw new PathSafetyError("Resolved path escapes the report folder.")
  }

  return absolutePath
}

/** Convert an absolute path back to a report-relative POSIX path. */
export function toReportRelativePath(reportId: string, absolutePath: string): string {
  const reportRoot = resolveReportRoot(reportId)
  const relative = path.relative(reportRoot, absolutePath)
  return relative.split(path.sep).join("/")
}
