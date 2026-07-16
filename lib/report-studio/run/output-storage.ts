import { randomUUID } from "node:crypto"
import { constants } from "node:fs"
import { access, link, mkdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  REPORT_OUTPUT_ROOT,
  type ReportOutputConfig,
} from "@/lib/report-studio/contract"

const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i
const SUPPORTED_TOKENS = new Set(["reportId", "runId", "date", "time", "timestamp"])

export class ReportOutputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ReportOutputError"
  }
}

export function reportOutputRoot(): string {
  return path.resolve(process.cwd(), REPORT_OUTPUT_ROOT)
}

function assertContained(root: string, candidate: string): void {
  const relative = path.relative(root, candidate)
  if (relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))) {
    return
  }
  throw new ReportOutputError("Report output path escapes public/PDF.")
}

function validatePathSegment(segment: string): void {
  if (
    !segment ||
    segment === "." ||
    segment === ".." ||
    /[<>:"|?*\u0000-\u001f]/.test(segment) ||
    /[. ]$/.test(segment) ||
    WINDOWS_RESERVED_NAME.test(segment)
  ) {
    throw new ReportOutputError(`Unsafe output directory segment: "${segment}".`)
  }
}

/** Resolve a manifest directory under public/PDF with strict containment. */
export function resolveOutputDirectory(directory: string): {
  absolutePath: string
  relativePath: string
} {
  if (path.isAbsolute(directory) || /^[a-zA-Z]:/.test(directory) || directory.includes("\\")) {
    throw new ReportOutputError("Output directory must be a POSIX path relative to public/PDF.")
  }

  const normalized = directory.trim().replace(/^\/+|\/+$/g, "")
  const segments = normalized ? normalized.split("/") : []
  for (const segment of segments) validatePathSegment(segment)

  const relativePath = segments.join("/")
  const absolutePath = path.resolve(reportOutputRoot(), ...segments)
  assertContained(reportOutputRoot(), absolutePath)
  return { absolutePath, relativePath }
}

/** Re-resolve a persisted POSIX artifact path and prove it remains contained. */
export function resolveStoredReportArtifact(storagePath: string): string {
  if (
    !storagePath ||
    path.isAbsolute(storagePath) ||
    /^[a-zA-Z]:/.test(storagePath) ||
    storagePath.includes("\\")
  ) {
    throw new ReportOutputError("Invalid persisted report artifact path.")
  }
  const segments = storagePath.split("/")
  for (const segment of segments) validatePathSegment(segment)
  const absolutePath = path.resolve(reportOutputRoot(), ...segments)
  assertContained(reportOutputRoot(), absolutePath)
  return absolutePath
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0")
}

function localDateTokens(now: Date): Record<string, string> {
  const year = now.getFullYear()
  const month = twoDigits(now.getMonth() + 1)
  const day = twoDigits(now.getDate())
  const hours = twoDigits(now.getHours())
  const minutes = twoDigits(now.getMinutes())
  const seconds = twoDigits(now.getSeconds())
  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}-${minutes}-${seconds}`,
    timestamp: `${year}${month}${day}-${hours}${minutes}${seconds}`,
  }
}

export function resolveOutputFileName(input: {
  template: string
  reportId: string
  runId: string
  now: Date
}): string {
  if (input.template.includes("/") || input.template.includes("\\") || input.template.includes("..")) {
    throw new ReportOutputError("Output filename template cannot contain path separators or traversal segments.")
  }

  const tokens = { reportId: input.reportId, runId: input.runId, ...localDateTokens(input.now) }
  const referencedTokens = [...input.template.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1])
  const unknown = referencedTokens.find((token) => !SUPPORTED_TOKENS.has(token))
  if (unknown) throw new ReportOutputError(`Unsupported filename token: {${unknown}}.`)

  let fileName = input.template.replace(/\{([^{}]+)\}/g, (_match, token: string) => tokens[token as keyof typeof tokens])
  if (/[{}]/.test(fileName)) throw new ReportOutputError("Filename template contains an invalid token expression.")

  // Normalize filesystem-hostile punctuation while keeping the fixed token
  // language predictable across Windows and Linux servers.
  fileName = fileName
    .replace(/[<>:"|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/[. ]+$/g, "")

  if (!fileName.toLowerCase().endsWith(".pdf")) fileName += ".pdf"
  if (!fileName || fileName.length > 180 || WINDOWS_RESERVED_NAME.test(fileName)) {
    throw new ReportOutputError("Resolved PDF filename is empty, reserved, or longer than 180 characters.")
  }
  return fileName
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK)
    return true
  } catch {
    return false
  }
}

function suffixedName(fileName: string, suffix: number): string {
  const extension = path.extname(fileName)
  const base = fileName.slice(0, -extension.length)
  return `${base}-${suffix}${extension}`
}

export interface StoredReportArtifact {
  absolutePath: string
  storagePath: string
  directory: string
  fileName: string
}

/**
 * Write through a same-directory temporary file and publish with an atomic
 * hard link. `link` fails when the destination exists, so concurrent runs
 * cannot overwrite one another and suffix selection remains non-destructive.
 */
export async function storeReportPdf(input: {
  pdf: Buffer
  output: ReportOutputConfig
  reportId: string
  runId: string
  now: Date
}): Promise<StoredReportArtifact> {
  const directory = resolveOutputDirectory(input.output.directory)
  await mkdir(directory.absolutePath, { recursive: true })

  const requestedName = resolveOutputFileName({
    template: input.output.fileNameTemplate,
    reportId: input.reportId,
    runId: input.runId,
    now: input.now,
  })
  const tempPath = path.join(directory.absolutePath, `.tmp-${input.runId}-${randomUUID()}.pdf`)
  assertContained(reportOutputRoot(), tempPath)
  await writeFile(tempPath, input.pdf, { flag: "wx" })

  try {
    for (let suffix = 0; suffix < 10_000; suffix += 1) {
      const fileName = suffix === 0 ? requestedName : suffixedName(requestedName, suffix)
      const absolutePath = path.join(directory.absolutePath, fileName)
      assertContained(reportOutputRoot(), absolutePath)
      try {
        await link(tempPath, absolutePath)
        await rm(tempPath, { force: true })
        const storagePath = [directory.relativePath, fileName].filter(Boolean).join("/")
        return { absolutePath, storagePath, directory: directory.relativePath, fileName }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST" || (await exists(absolutePath))) continue
        throw error
      }
    }
    throw new ReportOutputError("Could not allocate a unique PDF filename.")
  } catch (error) {
    await rm(tempPath, { force: true })
    throw error
  }
}

export async function removeReportArtifact(storagePath: string): Promise<void> {
  await rm(resolveStoredReportArtifact(storagePath), { force: true })
}
