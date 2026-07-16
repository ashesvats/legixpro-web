/**
 * Report Studio — fast, unpaginated HTML render (WP2 §7, §9)
 *
 * Loads a report's manifest (`report.json`) and design-time data
 * (`data.json`, unless overridden), renders `manifest.main` through a
 * report-scoped Nunjucks environment, and inlines `manifest.styles` CSS into
 * the HTML `<head>`. This is the FAST preview path used by the editor — no
 * pagination / Paged.js here (see `lib/report-studio/pdf/*` for that).
 */

import { promises as fs } from "node:fs"
import path from "node:path"
import {
  DEFAULT_DATA_FILE,
  MANIFEST_FILE,
  ReportManifest,
  ReportManifestSchema,
  type DefinitionKind,
} from "@/lib/report-studio/contract"
import { createReportNunjucksEnv, reportFolderPath } from "@/lib/report-studio/render/nunjucks-env"

export interface RenderReportResult {
  html: string
  warnings: string[]
}

async function readJsonFile(absPath: string): Promise<unknown> {
  const raw = await fs.readFile(absPath, "utf-8")
  return JSON.parse(raw)
}

async function fileExists(absPath: string): Promise<boolean> {
  try {
    await fs.access(absPath)
    return true
  } catch {
    return false
  }
}

/** Load and validate a report's `report.json`. Throws if missing/invalid. */
export async function loadReportManifest(
  reportId: string,
  kind: DefinitionKind = "report"
): Promise<ReportManifest> {
  const root = reportFolderPath(reportId, kind)
  const manifestPath = path.join(root, MANIFEST_FILE)

  let raw: unknown
  try {
    raw = await readJsonFile(manifestPath)
  } catch (error) {
    throw new Error(
      `Report "${reportId}" is missing or has an unreadable ${MANIFEST_FILE}: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }

  const parsed = ReportManifestSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error(
      `Report "${reportId}" has an invalid ${MANIFEST_FILE}: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    )
  }

  return parsed.data
}

/** Load the report's design-time data (`manifest.data`, default data.json). */
export async function loadReportData(
  reportId: string,
  manifest: ReportManifest,
  kind: DefinitionKind = "report"
): Promise<unknown> {
  const root = reportFolderPath(reportId, kind)
  const dataPath = path.join(root, manifest.data ?? DEFAULT_DATA_FILE)

  if (!(await fileExists(dataPath))) {
    return {}
  }

  try {
    return await readJsonFile(dataPath)
  } catch (error) {
    throw new Error(
      `Report "${reportId}" has an unreadable/invalid data file (${manifest.data}): ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }
}

/**
 * Render `manifest.main` against `data` (or the report's data.json when
 * `data` is undefined) and return the resulting HTML with `manifest.styles`
 * CSS inlined into `<head>`. This is the fast, UNPAGINATED preview path —
 * pagination is applied later, at PDF-generation time.
 */
export async function renderReport(
  reportId: string,
  dataOverride?: unknown,
  kind: DefinitionKind = "report"
): Promise<RenderReportResult> {
  const warnings: string[] = []
  const manifest = await loadReportManifest(reportId, kind)
  const root = reportFolderPath(reportId, kind)

  const data =
    dataOverride !== undefined ? dataOverride : await loadReportData(reportId, manifest, kind)

  const mainPath = path.join(root, manifest.main)
  if (!(await fileExists(mainPath))) {
    throw new Error(`Report "${reportId}" main template not found: ${manifest.main}`)
  }

  const env = createReportNunjucksEnv(reportId, kind)

  let body: string
  try {
    body = await new Promise<string>((resolve, reject) => {
      env.render(manifest.main, data as object, (err, res) => {
        if (err) reject(err)
        else resolve(res ?? "")
      })
    })
  } catch (error) {
    throw new Error(
      `Failed to render "${manifest.main}" for report "${reportId}": ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }

  let stylesCss = ""
  if (manifest.styles) {
    const stylesPath = path.join(root, manifest.styles)
    if (await fileExists(stylesPath)) {
      stylesCss = await fs.readFile(stylesPath, "utf-8")
    } else {
      warnings.push(`Referenced styles file not found: ${manifest.styles}`)
    }
  }

  const html = inlineStyles(body, stylesCss)

  return { html, warnings }
}

/**
 * Inline `css` into the `<head>` of `html` as a `<style>` tag. If the
 * rendered HTML has no `<head>` (a template rendering only a body fragment),
 * wrap it in a minimal document shell so the preview/PDF pipelines always
 * receive a well-formed HTML document.
 */
function inlineStyles(html: string, css: string): string {
  const styleTag = css.trim() ? `<style>\n${css}\n</style>` : ""

  const hasHtmlDoc = /<html[\s>]/i.test(html)
  if (!hasHtmlDoc) {
    return `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n${styleTag}\n</head>\n<body>\n${html}\n</body>\n</html>`
  }

  if (!styleTag) return html

  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${styleTag}\n</head>`)
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${styleTag}`)
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${styleTag}</head>`)
  }
  return `${styleTag}\n${html}`
}
