/**
 * Report Studio — gallery cover images.
 *
 * Produces the PNG shown on a Library / "New report" card by rendering the
 * definition's HTML (the same fast, unpaginated path the editor preview uses)
 * and screenshotting the first page in headless Chromium.
 *
 * Generation is LAZY: the image is produced on the first request that needs it
 * and written to `preview.png` inside the definition's own folder, so it
 * travels with an export archive and is deleted along with the report. A
 * present file is served as-is.
 *
 * Deliberately NOT handled yet (see docs/TODO.md): staleness. Editing a report
 * does not invalidate its cover — the file is regenerated only when absent.
 * Deleting `preview.png` from the editor's file tree forces a fresh one.
 *
 * Server-only: imports Puppeteer. Never import from a client component.
 */

import { randomUUID } from "node:crypto"
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import puppeteer from "puppeteer"
import {
  DEFAULT_PREVIEW_FILE,
  type DefinitionKind,
  type PageFormat,
  type PageOrientation,
} from "@/lib/report-studio/contract"
import { resolveDefinitionPath } from "@/lib/report-studio/paths"
import { reportFolderPath } from "@/lib/report-studio/render/nunjucks-env"
import { loadReportManifest, renderReport } from "@/lib/report-studio/render/render"

/** Page sizes in CSS pixels at 96dpi, portrait. */
const PAGE_PIXELS: Record<PageFormat, { width: number; height: number }> = {
  A4: { width: 794, height: 1123 },
  Letter: { width: 816, height: 1056 },
  Legal: { width: 816, height: 1344 },
}

function viewportFor(format: PageFormat, orientation: PageOrientation) {
  const { width, height } = PAGE_PIXELS[format]
  return orientation === "landscape" ? { width: height, height: width } : { width, height }
}

async function fileExists(absolutePath: string): Promise<boolean> {
  try {
    await stat(absolutePath)
    return true
  } catch {
    return false
  }
}

/**
 * In-flight generations, keyed by definition. Two cards requesting the same
 * missing cover at once would otherwise each launch Chromium and race to write
 * the same file; they share one render instead.
 */
const inFlight = new Map<string, Promise<Buffer>>()

/** Render `id`'s first page to PNG bytes and cache it as the definition's preview. */
async function generatePreviewImage(
  kind: DefinitionKind,
  id: string,
  previewRelPath: string
): Promise<Buffer> {
  const manifest = await loadReportManifest(id, kind)
  const { html } = await renderReport(id, undefined, kind)
  const root = reportFolderPath(id, kind)

  // Same trick as pdf/generate.ts: serve the render from a real file INSIDE
  // the folder so relative `styles/main.css` / `assets/logo.png` references
  // resolve as same-directory file:// resources.
  const tempHtmlPath = path.join(root, `.report-studio-preview-${randomUUID()}.html`)
  await writeFile(tempHtmlPath, html, "utf-8")

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--allow-file-access-from-files"],
  })

  try {
    const page = await browser.newPage()
    await page.setViewport(viewportFor(manifest.pagination.format, manifest.pagination.orientation))
    await page.goto(pathToFileURL(tempHtmlPath).href, { waitUntil: "load" })

    // Viewport-sized (not fullPage): one page's worth is the cover.
    const shot = await page.screenshot({ type: "png", fullPage: false })
    const buffer = Buffer.from(shot)

    // Publish atomically — a concurrent reader must never see a partial PNG.
    const previewAbsPath = resolveDefinitionPath(kind, id, previewRelPath)
    const tempPngPath = path.join(root, `.report-studio-preview-${randomUUID()}.png`)
    await writeFile(tempPngPath, buffer)
    await rename(tempPngPath, previewAbsPath)

    return buffer
  } finally {
    await browser.close()
    await rm(tempHtmlPath, { force: true })
  }
}

export interface PreviewImageResult {
  buffer: Buffer
  contentType: "image/png"
}

/**
 * Return the definition's cover image, rendering and caching it if absent.
 * Throws if the definition cannot be rendered (invalid manifest, broken
 * template) — the caller decides what a card without a cover looks like.
 */
export async function getOrCreatePreviewImage(
  kind: DefinitionKind,
  id: string
): Promise<PreviewImageResult> {
  const manifest = await loadReportManifest(id, kind)
  const previewRelPath = manifest.preview ?? DEFAULT_PREVIEW_FILE
  const previewAbsPath = resolveDefinitionPath(kind, id, previewRelPath)

  if (await fileExists(previewAbsPath)) {
    return { buffer: await readFile(previewAbsPath), contentType: "image/png" }
  }

  const key = `${kind}:${id}`
  const existing = inFlight.get(key)
  if (existing) {
    return { buffer: await existing, contentType: "image/png" }
  }

  const pending = generatePreviewImage(kind, id, previewRelPath)
  inFlight.set(key, pending)

  try {
    return { buffer: await pending, contentType: "image/png" }
  } finally {
    inFlight.delete(key)
  }
}
