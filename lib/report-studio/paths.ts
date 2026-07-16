/**
 * Report Studio — path-safety helpers (WP1).
 *
 * Every filesystem operation in `fs-service.ts`, `manifest.ts`, `library.ts`,
 * `templates.ts`, and `archive.ts` must resolve paths through this module. It
 * is the single place that turns an id + relative POSIX path into an absolute
 * filesystem path, rejecting anything that could escape that definition's own
 * folder — under `public/reports/<id>/` for reports, `report-templates/<id>/`
 * for starter templates.
 *
 * The archive importer leans on this hardest: every entry path in an uploaded
 * zip goes through `assertSafeRelPath` before a single byte is written, which
 * is what closes zip-slip.
 *
 * The shared contract's `RelPath` / `ReportIdSchema` (see
 * `lib/report-studio/contract.ts`) already reject absolute paths, `..`
 * segments, and backslashes at the Zod layer. This module re-validates
 * (callers may not always go through Zod first) and adds a final
 * belt-and-braces containment check after resolving the absolute path.
 */

import path from "node:path"
import {
  REPORTS_ROOT,
  REPORT_TEMPLATES_ROOT,
  ReportIdSchema,
  type DefinitionKind,
} from "@/lib/report-studio/contract"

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

/** Absolute path to the `report-templates` root. */
export function templatesRootDir(): string {
  return path.join(process.cwd(), ...REPORT_TEMPLATES_ROOT.split("/"))
}

/**
 * Absolute path to the root holding definitions of `kind`. Reports and
 * templates share one folder shape, so every path helper below takes the kind
 * and the rest of the containment logic stays identical for both.
 */
export function definitionRootDir(kind: DefinitionKind): string {
  return kind === "template" ? templatesRootDir() : reportsRootDir()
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

/** Absolute path to one definition's folder, e.g. public/reports/<id>/. */
export function resolveDefinitionRoot(kind: DefinitionKind, id: string): string {
  const safeId = assertValidReportId(id)
  return path.join(definitionRootDir(kind), safeId)
}

/**
 * Resolve a relative POSIX path against an arbitrary root, guaranteeing the
 * result stays inside it. This is the single containment implementation every
 * other resolver delegates to — including the archive importer, which resolves
 * untrusted zip entry paths against a staging folder that has no id yet.
 */
export function resolveWithinRoot(rootPath: string, relPath: string): string {
  const safeRelPath = assertSafeRelPath(relPath)
  const absolutePath = path.join(rootPath, ...safeRelPath.split("/"))

  // Defense in depth: confirm the resolved path never escapes the root.
  const normalizedRoot = path.resolve(rootPath) + path.sep
  const normalizedTarget = path.resolve(absolutePath)
  if (normalizedTarget + path.sep !== normalizedRoot && !normalizedTarget.startsWith(normalizedRoot)) {
    throw new PathSafetyError("Resolved path escapes the report folder.")
  }

  return absolutePath
}

/**
 * Resolve a definition-relative POSIX path to an absolute filesystem path,
 * guaranteeing the result stays inside that definition's folder.
 */
export function resolveDefinitionPath(kind: DefinitionKind, id: string, relPath: string): string {
  return resolveWithinRoot(resolveDefinitionRoot(kind, id), relPath)
}

/** Absolute path to a report's root folder, e.g. public/reports/<reportId>/. */
export function resolveReportRoot(reportId: string): string {
  return resolveDefinitionRoot("report", reportId)
}

/**
 * Resolve a report-relative POSIX path to an absolute filesystem path,
 * guaranteeing the result stays inside the report's folder.
 */
export function resolveReportPath(reportId: string, relPath: string): string {
  return resolveDefinitionPath("report", reportId, relPath)
}

/** Convert an absolute path back to a definition-relative POSIX path. */
export function toDefinitionRelativePath(
  kind: DefinitionKind,
  id: string,
  absolutePath: string
): string {
  const root = resolveDefinitionRoot(kind, id)
  const relative = path.relative(root, absolutePath)
  return relative.split(path.sep).join("/")
}

/** Convert an absolute path back to a report-relative POSIX path. */
export function toReportRelativePath(reportId: string, absolutePath: string): string {
  return toDefinitionRelativePath("report", reportId, absolutePath)
}
