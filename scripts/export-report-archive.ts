#!/usr/bin/env node

import { createHash } from "node:crypto"
import { lstat, readFile, readdir, writeFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { strToU8, zipSync } from "fflate"

const ARCHIVE_KIND = "report-studio-archive"
const SCHEMA_VERSION = 1
const MAX_ENTRIES = 500
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_TOTAL_BYTES = 50 * 1024 * 1024
const ALLOWED_EXTENSIONS = new Set(["css", "cjs", "gif", "html", "htm", "jpeg", "jpg", "js", "json", "markdown", "md", "mjs", "njk", "pdf", "png", "svg", "webp"])

interface ArchiveFile { path: string; sizeBytes: number; sha256: string }

function usage(): never {
  console.error("Usage: tsx scripts/export-report-archive.ts <report-folder> [archive.zip] [--exported-by email]")
  process.exit(1)
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

function extensionOf(relativePath: string): string {
  return path.posix.extname(relativePath).slice(1).toLowerCase()
}

function assertSafeRelativePath(relativePath: string): void {
  const normalized = path.posix.normalize(relativePath)
  if (!relativePath || relativePath.startsWith("/") || relativePath.includes("\\") || normalized !== relativePath || relativePath.split("/").some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error(`Unsafe report-relative path: ${relativePath}`)
  }
}

async function collectFiles(root: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(path.join(root, prefix), { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    if (entry.name.startsWith(".") || (prefix === "" && entry.name === "export.json")) continue
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
    assertSafeRelativePath(relativePath)
    const absolutePath = path.join(root, relativePath)
    const stats = await lstat(absolutePath)
    if (stats.isSymbolicLink()) throw new Error(`Symbolic links are not allowed: ${relativePath}`)
    if (stats.isDirectory()) files.push(...(await collectFiles(root, relativePath)))
    else if (stats.isFile()) {
      if (!ALLOWED_EXTENSIONS.has(extensionOf(relativePath))) throw new Error(`Unsupported report file type: ${relativePath}`)
      files.push(relativePath)
    }
  }
  return files.sort()
}

function parseArguments(argv: string[]): { reportFolder: string; archivePath: string; exportedBy?: string } {
  const positional: string[] = []
  let exportedBy: string | undefined
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === "--exported-by") exportedBy = argv[++index] || usage()
    else if (argument === "--help" || argument === "-h") usage()
    else if (argument.startsWith("-")) throw new Error(`Unknown option: ${argument}`)
    else positional.push(argument)
  }
  if (positional.length < 1 || positional.length > 2) usage()
  const reportFolder = path.resolve(positional[0])
  return { reportFolder, archivePath: path.resolve(positional[1] ?? `${path.basename(reportFolder)}.zip`), exportedBy }
}

async function main(): Promise<void> {
  const { reportFolder, archivePath, exportedBy } = parseArguments(process.argv.slice(2))
  const manifest = JSON.parse(await readFile(path.join(reportFolder, "report.json"), "utf8")) as { id?: unknown; name?: unknown }
  if (typeof manifest.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.id) || typeof manifest.name !== "string" || !manifest.name.trim()) {
    throw new Error("report.json must contain a valid kebab-case string id and a non-empty name")
  }

  const relativePaths = await collectFiles(reportFolder)
  if (!relativePaths.includes("report.json")) throw new Error("Report folder must contain report.json")
  if (relativePaths.length > MAX_ENTRIES) throw new Error(`Report has more than ${MAX_ENTRIES} files`)

  const zipInput: Record<string, Uint8Array> = {}
  const files: ArchiveFile[] = []
  let totalBytes = 0
  for (const relativePath of relativePaths) {
    const bytes = new Uint8Array(await readFile(path.join(reportFolder, relativePath)))
    if (bytes.byteLength > MAX_FILE_BYTES) throw new Error(`${relativePath} exceeds the ${MAX_FILE_BYTES}-byte file limit`)
    totalBytes += bytes.byteLength
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error(`Report exceeds the ${MAX_TOTAL_BYTES}-byte total size limit`)
    zipInput[`report/${relativePath}`] = bytes
    files.push({ path: relativePath, sizeBytes: bytes.byteLength, sha256: sha256(bytes) })
  }

  zipInput["export.json"] = strToU8(`${JSON.stringify({ kind: ARCHIVE_KIND, schemaVersion: SCHEMA_VERSION, reportId: manifest.id, reportName: manifest.name, exportedAt: new Date().toISOString(), ...(exportedBy ? { exportedBy } : {}), files }, null, 2)}\n`)
  await writeFile(archivePath, zipSync(zipInput, { level: 6 }))
  console.log(`Created ${archivePath}`)
  console.log(`  report: ${manifest.name} (${manifest.id})`)
  console.log(`  files: ${files.length}`)
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1 })
