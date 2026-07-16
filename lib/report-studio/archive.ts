/**
 * Report Studio — import / export archive.
 *
 * A report definition round-trips as a zip:
 *
 *   export.json          <- envelope: schema version, provenance, checksums
 *   report/report.json   <- the definition itself, byte-identical to on-disk
 *   report/main.njk
 *   report/...
 *
 * Export packs a report folder; import unpacks one back into a NEW report.
 * Both are gated on `reports:manage` (see app/(protected)/report-studio/actions.ts
 * and docs/AUTHENTICATION.md) — a report folder is authored source, not output,
 * so `reports:export` (which gates generated PDFs) is deliberately not enough.
 *
 * SECURITY: an uploaded archive is untrusted input. Every guard below runs
 * BEFORE any byte is written, and the result is published through
 * `materializeReport` so a rejected archive leaves nothing behind.
 */

import { createHash } from "node:crypto"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { strFromU8, strToU8, unzipSync, zipSync, type Unzipped } from "fflate"
import {
  ARCHIVE_ALLOWED_EXTENSIONS,
  ARCHIVE_ENVELOPE_FILE,
  ARCHIVE_LIMITS,
  ARCHIVE_REPORT_PREFIX,
  ARCHIVE_SCHEMA_VERSION,
  MANIFEST_FILE,
  ReportArchiveEnvelopeSchema,
  ReportManifestSchema,
  type ImportReportResult,
  type ReportArchiveEntry,
  type ReportArchiveEnvelope,
  type ReportManifest,
} from "@/lib/report-studio/contract"
import { materializeReport, resolveNewReportId } from "@/lib/report-studio/library"
import { assertSafeRelPath, resolveReportRoot, resolveWithinRoot } from "@/lib/report-studio/paths"
import { readManifest, writeManifestToRoot } from "@/lib/report-studio/manifest"

export class ArchiveError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ArchiveError"
  }
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

function extensionOf(relPath: string): string {
  const base = relPath.slice(relPath.lastIndexOf("/") + 1)
  const dot = base.lastIndexOf(".")
  return dot < 0 ? "" : base.slice(dot + 1).toLowerCase()
}

/* ------------------------------------------------------------------ *
 * Export
 * ------------------------------------------------------------------ */

/** Recursively collect a report's files as report-relative POSIX paths. */
async function collectReportFiles(rootPath: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(path.join(rootPath, prefix), { withFileTypes: true })
  const files: string[] = []

  for (const entry of entries) {
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name

    // Skip the render pipeline's in-flight temp files and any other dot-file
    // scratch; they are not part of the definition.
    if (entry.name.startsWith(".")) continue

    if (entry.isDirectory()) {
      files.push(...(await collectReportFiles(rootPath, relPath)))
    } else if (entry.isFile()) {
      files.push(relPath)
    }
  }

  return files
}

export interface PackedArchive {
  fileName: string
  bytes: Uint8Array
}

/**
 * Pack a report folder into an archive. Fails if the report has no valid
 * manifest — exporting a definition that cannot be imported back is not worth
 * producing.
 */
export async function packReportArchive(
  reportId: string,
  options: { exportedBy?: string } = {}
): Promise<PackedArchive> {
  const manifest = await readManifest(reportId)
  if (!manifest) {
    throw new ArchiveError(`Report "${reportId}" has a missing or invalid ${MANIFEST_FILE}.`)
  }

  const reportRoot = resolveReportRoot(reportId)
  const relPaths = await collectReportFiles(reportRoot)
  if (relPaths.length === 0) {
    throw new ArchiveError(`Report "${reportId}" has no files to export.`)
  }

  const zipInput: Record<string, Uint8Array> = {}
  const files: ReportArchiveEntry[] = []

  for (const relPath of relPaths) {
    const bytes = new Uint8Array(await readFile(resolveWithinRoot(reportRoot, relPath)))
    zipInput[`${ARCHIVE_REPORT_PREFIX}${relPath}`] = bytes
    files.push({ path: relPath, sizeBytes: bytes.byteLength, sha256: sha256(bytes) })
  }

  const envelope: ReportArchiveEnvelope = {
    kind: "report-studio-archive",
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    reportId,
    reportName: manifest.name,
    exportedAt: new Date().toISOString(),
    exportedBy: options.exportedBy,
    files,
  }

  zipInput[ARCHIVE_ENVELOPE_FILE] = strToU8(JSON.stringify(envelope, null, 2) + "\n")

  return {
    fileName: `${reportId}.zip`,
    bytes: zipSync(zipInput, { level: 6 }),
  }
}

/* ------------------------------------------------------------------ *
 * Import
 * ------------------------------------------------------------------ */

/**
 * Inflate the archive, rejecting anything unsafe BEFORE decompressing it.
 *
 * fflate's `filter` runs against the central directory, so `originalSize` is
 * the declared UNCOMPRESSED size and is available without inflating the entry.
 * Checking that (rather than the compressed size) is what stops a zip bomb —
 * a 50KB archive can declare 5GB, and we refuse it while it is still 50KB.
 */
function inflateArchive(bytes: Uint8Array): { unzipped: Unzipped; violations: string[] } {
  const violations: string[] = []
  let entryCount = 0
  let totalBytes = 0

  const unzipped = unzipSync(bytes, {
    filter: (file) => {
      // Directory entries carry no content; nothing to extract or validate.
      if (file.name.endsWith("/")) return false

      entryCount += 1
      if (entryCount > ARCHIVE_LIMITS.maxEntries) {
        violations.push(`Archive has more than ${ARCHIVE_LIMITS.maxEntries} files.`)
        return false
      }

      if (file.originalSize !== undefined) {
        if (file.originalSize > ARCHIVE_LIMITS.maxFileBytes) {
          violations.push(`"${file.name}" exceeds the ${ARCHIVE_LIMITS.maxFileBytes} byte file limit.`)
          return false
        }

        totalBytes += file.originalSize
        if (totalBytes > ARCHIVE_LIMITS.maxTotalBytes) {
          violations.push(`Archive expands beyond the ${ARCHIVE_LIMITS.maxTotalBytes} byte limit.`)
          return false
        }
      }

      if (file.name === ARCHIVE_ENVELOPE_FILE) return true

      if (!file.name.startsWith(ARCHIVE_REPORT_PREFIX)) {
        violations.push(`Unexpected entry outside "${ARCHIVE_REPORT_PREFIX}": "${file.name}".`)
        return false
      }

      const relPath = file.name.slice(ARCHIVE_REPORT_PREFIX.length)

      // The zip-slip gate: the SAME guard every other Report Studio write goes
      // through. Rejects absolute paths, drive letters, backslashes, and "..".
      try {
        assertSafeRelPath(relPath)
      } catch (error) {
        violations.push(
          `Unsafe path "${file.name}": ${error instanceof Error ? error.message : "rejected"}`
        )
        return false
      }

      if (!ARCHIVE_ALLOWED_EXTENSIONS.includes(extensionOf(relPath))) {
        violations.push(`File type not allowed in an archive: "${relPath}".`)
        return false
      }

      return true
    },
  })

  // Violations are returned rather than thrown so the caller can answer "this
  // isn't a Report Studio archive" first — otherwise picking an unrelated zip
  // reports a confusing complaint about its entry paths.
  return { unzipped, violations }
}

function readEnvelope(unzipped: Unzipped): ReportArchiveEnvelope {
  const raw = unzipped[ARCHIVE_ENVELOPE_FILE]
  if (!raw) {
    throw new ArchiveError(
      `Not a Report Studio archive: ${ARCHIVE_ENVELOPE_FILE} is missing.`
    )
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(strFromU8(raw))
  } catch {
    throw new ArchiveError(`${ARCHIVE_ENVELOPE_FILE} is not valid JSON.`)
  }

  const parsed = ReportArchiveEnvelopeSchema.safeParse(parsedJson)
  if (!parsed.success) {
    // A version mismatch is the likeliest cause and the most useful thing to
    // say, so check it before falling back to the raw Zod issue.
    const version = (parsedJson as { schemaVersion?: unknown })?.schemaVersion
    if (typeof version === "number" && version !== ARCHIVE_SCHEMA_VERSION) {
      throw new ArchiveError(
        `Archive format v${version} is not supported by this version of Report Studio (expected v${ARCHIVE_SCHEMA_VERSION}).`
      )
    }
    throw new ArchiveError(
      `${ARCHIVE_ENVELOPE_FILE} is invalid: ${parsed.error.issues[0]?.message ?? "unrecognized shape"}`
    )
  }

  return parsed.data
}

/**
 * Confirm the archive contains exactly the files the envelope declares, with
 * the checksums it declares. A mismatch means corruption or tampering; either
 * way the archive is not what it says it is, so it is refused rather than
 * partially trusted.
 */
function verifyAgainstEnvelope(unzipped: Unzipped, envelope: ReportArchiveEnvelope): void {
  const present = new Set(
    Object.keys(unzipped)
      .filter((name) => name.startsWith(ARCHIVE_REPORT_PREFIX))
      .map((name) => name.slice(ARCHIVE_REPORT_PREFIX.length))
  )

  for (const entry of envelope.files) {
    const bytes = unzipped[`${ARCHIVE_REPORT_PREFIX}${entry.path}`]
    if (!bytes) {
      throw new ArchiveError(`Archive is missing a declared file: "${entry.path}".`)
    }
    if (sha256(bytes) !== entry.sha256) {
      throw new ArchiveError(`Checksum mismatch for "${entry.path}" — the archive is corrupt.`)
    }
    present.delete(entry.path)
  }

  if (present.size > 0) {
    throw new ArchiveError(
      `Archive contains undeclared files: ${[...present].slice(0, 3).join(", ")}.`
    )
  }
}

/** Parse and validate the report.json carried inside the archive. */
function readArchivedManifest(unzipped: Unzipped): ReportManifest {
  const raw = unzipped[`${ARCHIVE_REPORT_PREFIX}${MANIFEST_FILE}`]
  if (!raw) {
    throw new ArchiveError(`Archive is missing ${MANIFEST_FILE}.`)
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(strFromU8(raw))
  } catch {
    throw new ArchiveError(`Archived ${MANIFEST_FILE} is not valid JSON.`)
  }

  const parsed = ReportManifestSchema.safeParse(parsedJson)
  if (!parsed.success) {
    throw new ArchiveError(
      `Archived ${MANIFEST_FILE} is invalid: ${parsed.error.issues[0]?.message ?? "unrecognized shape"}`
    )
  }

  return parsed.data
}

interface ValidatedArchive {
  unzipped: Unzipped
  envelope: ReportArchiveEnvelope
  manifest: ReportManifest
}

/**
 * Every validation an archive must pass, in one place, so `inspect` cannot
 * accept something `unpack` would later reject — the import form would then
 * show a happy prefilled dialog for an archive that fails on submit.
 */
function readAndValidateArchive(bytes: Uint8Array): ValidatedArchive {
  assertUploadSize(bytes)

  const { unzipped, violations } = inflateArchive(bytes)

  // Identify the archive before complaining about its contents.
  const envelope = readEnvelope(unzipped)

  if (violations.length > 0) {
    throw new ArchiveError(violations[0])
  }

  verifyAgainstEnvelope(unzipped, envelope)
  const manifest = readArchivedManifest(unzipped)

  return { unzipped, envelope, manifest }
}

/** Inspect an archive without importing it — used to prefill the import form. */
export async function inspectReportArchive(bytes: Uint8Array): Promise<ReportArchiveEnvelope> {
  return readAndValidateArchive(bytes).envelope
}

function assertUploadSize(bytes: Uint8Array): void {
  if (bytes.byteLength > ARCHIVE_LIMITS.maxUploadBytes) {
    throw new ArchiveError(
      `Archive is larger than the ${Math.floor(ARCHIVE_LIMITS.maxUploadBytes / (1024 * 1024))}MB upload limit.`
    )
  }
}

/**
 * Import an archive as a NEW report.
 *
 * Never overwrites: the id is claimed through `resolveNewReportId`, which
 * throws if it is taken, and the caller re-prompts with a different one.
 */
export async function unpackReportArchive(
  bytes: Uint8Array,
  options: { name?: string; id?: string } = {}
): Promise<ImportReportResult> {
  const { unzipped, envelope, manifest: archivedManifest } = readAndValidateArchive(bytes)

  const warnings: string[] = []
  const name = (options.name ?? envelope.reportName).trim()
  const id = await resolveNewReportId({ name, id: options.id ?? envelope.reportId })

  await materializeReport(id, async (stagingPath) => {
    for (const entry of envelope.files) {
      // Resolve against staging through the shared containment guard — the
      // path was validated during inflate, and is re-checked here because this
      // is the call that actually writes.
      const targetPath = resolveWithinRoot(stagingPath, entry.path)
      await mkdir(path.dirname(targetPath), { recursive: true })
      await writeFile(targetPath, unzipped[`${ARCHIVE_REPORT_PREFIX}${entry.path}`])
    }

    // The imported report owns its own id/name; the archive's are provenance,
    // recorded in the envelope, not identity.
    const manifest: ReportManifest = {
      ...archivedManifest,
      id,
      name,
      createdAt: undefined,
      updatedAt: undefined,
    }
    await writeManifestToRoot(stagingPath, manifest)
  })

  if (envelope.reportId !== id) {
    warnings.push(`Imported as "${id}" (the archive was exported as "${envelope.reportId}").`)
  }

  return { id, name, warnings }
}
