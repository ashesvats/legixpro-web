/**
 * Report Studio — Nunjucks environment factory (WP2)
 *
 * Builds a Nunjucks `Environment` whose `FileSystemLoader` is scoped to a
 * single report folder under `public/reports/<reportId>/`, so `{% extends %}`,
 * `{% include %}`, and `{% import %}` resolve relative to that folder and
 * cannot escape it. Also registers the Report Studio filter library.
 */

import path from "node:path"
import nunjucks from "nunjucks"
import { REPORTS_ROOT, ReportIdSchema } from "@/lib/report-studio/contract"
import { REPORT_STUDIO_FILTERS } from "@/lib/report-studio/render/filters"

/** Absolute, on-disk folder for a given report id. Validates the id first. */
export function reportFolderPath(reportId: string): string {
  const parsed = ReportIdSchema.safeParse(reportId)
  if (!parsed.success) {
    throw new Error(`Invalid report id: ${reportId}`)
  }
  return path.join(process.cwd(), REPORTS_ROOT, parsed.data)
}

/**
 * Build a Nunjucks Environment scoped to `reportId`'s folder. The
 * FileSystemLoader is rooted at the report folder only (no parent
 * directories), so templates cannot `{% include %}`/`{% extends %}` their way
 * out of the report. Nunjucks itself also rejects ".." path segments in its
 * loader path resolution.
 */
export function createReportNunjucksEnv(reportId: string): nunjucks.Environment {
  const root = reportFolderPath(reportId)

  const loader = new nunjucks.FileSystemLoader(root, {
    watch: false,
    noCache: true,
  })

  const env = new nunjucks.Environment(loader, {
    autoescape: true,
    throwOnUndefined: false,
    trimBlocks: false,
    lstripBlocks: false,
  })

  for (const [name, fn] of Object.entries(REPORT_STUDIO_FILTERS)) {
    env.addFilter(name, fn)
  }

  return env
}
