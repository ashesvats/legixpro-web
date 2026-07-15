/**
 * Report Studio — Paged.js integration (WP2 §7, §10)
 *
 * Builds the `@page` CSS for a report's `pagination` config (format,
 * orientation, margins, footer with {page}/{pages} tokens) and injects the
 * Paged.js polyfill into a Puppeteer page so page counters and running
 * footers are produced by the CSS Paged Media engine itself, per the frozen
 * plan ("page numbers via `@page` CSS").
 */

import { promises as fs } from "node:fs"
import path from "node:path"
import type { Page } from "puppeteer"
import { PaginationConfig } from "@/lib/report-studio/contract"

let cachedPolyfillSource: string | null = null

/** Read (and cache) the Paged.js polyfill bundle shipped in node_modules. */
async function loadPagedJsPolyfillSource(): Promise<string> {
  if (cachedPolyfillSource) return cachedPolyfillSource
  const polyfillPath = path.join(process.cwd(), "node_modules", "pagedjs", "dist", "paged.polyfill.js")
  cachedPolyfillSource = await fs.readFile(polyfillPath, "utf-8")
  return cachedPolyfillSource
}

/**
 * Turn a footer template like "Page {page} of {pages}" into a CSS `content`
 * value using `counter(page)` / `counter(pages)`, e.g.
 * `"Page " counter(page) " of " counter(pages)`.
 */
function footerTemplateToCssContent(template: string): string {
  const parts: string[] = []
  const tokenRe = /\{page\}|\{pages\}/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  const pushLiteral = (text: string) => {
    if (text.length === 0) return
    parts.push(JSON.stringify(text))
  }

  while ((match = tokenRe.exec(template)) !== null) {
    pushLiteral(template.slice(lastIndex, match.index))
    parts.push(match[0] === "{page}" ? "counter(page)" : "counter(pages)")
    lastIndex = tokenRe.lastIndex
  }
  pushLiteral(template.slice(lastIndex))

  return parts.length > 0 ? parts.join(" ") : '""'
}

/** Build the `@page` CSS rules driving Paged.js from a report's pagination config. */
export function buildPageCss(pagination: PaginationConfig): string {
  const sizeKeyword = pagination.format.toLowerCase()
  const size = pagination.orientation === "landscape" ? `${sizeKeyword} landscape` : sizeKeyword

  const footerBlock = pagination.footer
    ? `
  @bottom-center {
    content: ${footerTemplateToCssContent(pagination.footer)};
  }`
    : ""

  return `
@page {
  size: ${size};
  margin: ${pagination.margins};${footerBlock}
}
`
}

/**
 * Inject the Paged.js polyfill + generated `@page` CSS into `page` and wait
 * for pagination to finish running. Assumes `page` already has the report's
 * rendered HTML loaded (see `pdf/generate.ts`).
 */
export async function runPagedJs(page: Page, pagination: PaginationConfig): Promise<void> {
  const pageCss = buildPageCss(pagination)
  await page.addStyleTag({ content: pageCss })

  const polyfillSource = await loadPagedJsPolyfillSource()

  // Tell the polyfill to signal completion via a global flag we can poll.
  // Injected as raw script text (not a page.evaluate closure) so it survives
  // as-is regardless of how this project is transpiled/bundled.
  await page.addScriptTag({
    content:
      "window.PagedConfig = { auto: true, after: function () { window.__pagedjsDone = true; } };",
  })

  await page.addScriptTag({ content: polyfillSource })

  await page.waitForFunction("window.__pagedjsDone === true", { timeout: 60_000 })
}
