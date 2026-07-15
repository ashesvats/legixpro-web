/**
 * Report Studio — PDF generation (WP2 §7, §10, §12)
 *
 * Renders a report's HTML (via `render/render.ts`) and turns it into a PDF
 * using headless Chromium (Puppeteer). When `manifest.pagination.enabled`,
 * Paged.js runs inside the page first so page counters/footers come from the
 * author's `@page` CSS (see `pdf/paged.ts`); otherwise Puppeteer prints the
 * HTML as a single, unpaginated flow.
 *
 * Server-only: Puppeteer must never be imported into client bundles. This
 * module is only ever imported from route handlers (Node runtime), so no
 * bundler guard package is needed; do not import it from client components.
 */

import { randomUUID } from "node:crypto"
import { promises as fs } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import puppeteer from "puppeteer"
import { PaginationConfig } from "@/lib/report-studio/contract"
import { loadReportManifest, renderReport } from "@/lib/report-studio/render/render"
import { reportFolderPath } from "@/lib/report-studio/render/nunjucks-env"
import { buildPageCss, runPagedJs } from "@/lib/report-studio/pdf/paged"

export interface GeneratePdfResult {
  pdf: Buffer
  warnings: string[]
}

/** CSS length (e.g. "20mm") -> Puppeteer PDF margin object for the non-paginated path. */
function marginFromConfig(margins: string) {
  return { top: margins, bottom: margins, left: margins, right: margins }
}

/**
 * Render `reportId` (against `data.json` or `dataOverride`) and produce a PDF
 * `Buffer`. Honors `report.json.pagination`:
 *  - `enabled: true`  → Paged.js runs in-page; page size/margins/footer come
 *    from generated `@page` CSS; `preferCSSPageSize` lets that CSS win.
 *  - `enabled: false` → plain Puppeteer `page.pdf()`, single flow, no
 *    counters; page size/margins/orientation still come from the manifest.
 */
export async function generateReportPdf(reportId: string, dataOverride?: unknown): Promise<GeneratePdfResult> {
  const manifest = await loadReportManifest(reportId)
  const { html, warnings } = await renderReport(reportId, dataOverride)
  const pagination: PaginationConfig = manifest.pagination

  // Render is loaded via a temporary file INSIDE the report folder (rather
  // than `page.setContent`) so that relative asset/stylesheet references
  // authored in the templates (e.g. `<link href="styles/main.css">`,
  // `assets/logo.png`) resolve as real same-origin `file://` resources.
  // Paged.js in particular re-fetches stylesheets via XHR to read `@page`
  // rules, which fails with an "Invalid URL" error against `about:blank`
  // (the origin `page.setContent` uses).
  const root = reportFolderPath(reportId)
  const tempFileName = `.report-studio-render-${randomUUID()}.html`
  const tempFilePath = path.join(root, tempFileName)
  await fs.writeFile(tempFilePath, html, "utf-8")

  // `--allow-file-access-from-files`: the rendered doc is loaded via a
  // `file://` URL (see above) so relative asset paths resolve; by default
  // Chromium gives `file://` documents a `null`/opaque origin and blocks XHR
  // to other `file://` resources (CORS), which breaks Paged.js's internal
  // stylesheet re-fetch. This flag lifts that restriction for local files.
  const browser = await puppeteer.launch({ headless: true, args: ["--allow-file-access-from-files"] })
  try {
    const page = await browser.newPage()
    await page.goto(pathToFileURL(tempFilePath).href, { waitUntil: "load" })

    let pdfUint8: Uint8Array
    if (pagination.enabled) {
      await runPagedJs(page, pagination)
      pdfUint8 = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
      })
    } else {
      // Single-flow print: still inject the @page size/margin rules (minus
      // the footer/counters) so the manifest's format/orientation/margins
      // apply even without Paged.js.
      await page.addStyleTag({ content: buildPageCss({ ...pagination, footer: undefined }) })
      pdfUint8 = await page.pdf({
        format: pagination.format,
        landscape: pagination.orientation === "landscape",
        margin: marginFromConfig(pagination.margins),
        printBackground: true,
        preferCSSPageSize: true,
      })
    }

    return { pdf: Buffer.from(pdfUint8), warnings }
  } finally {
    await browser.close()
    await fs.rm(tempFilePath, { force: true })
  }
}
