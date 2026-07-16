/**
 * Report Studio — Nunjucks environment factory (WP2)
 *
 * Builds a Nunjucks `Environment` whose `FileSystemLoader` is scoped to a
 * single definition folder (a report, or a starter template), so `{% extends %}`,
 * `{% include %}`, and `{% import %}` resolve relative to that folder and
 * cannot escape it. Also registers the Report Studio filter library.
 */

import nunjucks from "nunjucks"
import type { DefinitionKind } from "@/lib/report-studio/contract"
import { resolveDefinitionRoot } from "@/lib/report-studio/paths"
import { REPORT_STUDIO_FILTERS } from "@/lib/report-studio/render/filters"

/**
 * Absolute, on-disk folder for a given definition id. Validates the id first.
 *
 * `kind` defaults to "report"; the gallery passes "template" so a starter
 * template can be rendered for its cover image without ever being copied into
 * `public/reports` first.
 */
export function reportFolderPath(reportId: string, kind: DefinitionKind = "report"): string {
  return resolveDefinitionRoot(kind, reportId)
}

/**
 * Build a Nunjucks Environment scoped to `reportId`'s folder. The
 * FileSystemLoader is rooted at the report folder only (no parent
 * directories), so templates cannot `{% include %}`/`{% extends %}` their way
 * out of the report. Nunjucks itself also rejects ".." path segments in its
 * loader path resolution.
 */
export function createReportNunjucksEnv(
  reportId: string,
  kind: DefinitionKind = "report"
): nunjucks.Environment {
  const root = reportFolderPath(reportId, kind)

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
