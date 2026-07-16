/**
 * Report Studio — shared contract (Phase 0)
 *
 * Single source of truth for the types + Zod schemas shared across all three
 * work packages:
 *   - WP1 Foundation & storage  (filesystem service, manifest, server actions)
 *   - WP2 Render & PDF pipeline  (Nunjucks render, Paged.js, PDF)
 *   - WP3 Editor UI              (file tree, tabs, properties panel, preview)
 *
 * See docs/REPORT_STUDIO_PLAN.md. Do not add package-specific concerns here;
 * this file must stay dependency-free (types + Zod only) so every layer can
 * import it without pulling in server- or client-only code.
 */

import { z } from "zod"

/* ------------------------------------------------------------------ *
 * Storage location
 * ------------------------------------------------------------------ */

/** Root, relative to the Next.js project cwd. Reports live one folder deep. */
export const REPORTS_ROOT = "public/reports" as const

/**
 * Root for the starter templates offered on the "New report" screen. Same
 * folder shape as a report, but deliberately OUTSIDE `public/`: a template is
 * never rendered for a customer, never has a ReportRun, and must not be
 * statically served. (`REPORTS_ROOT` living under `public/` is a known wart —
 * see docs/REPORT_STUDIO_ARCHITECTURE.md — not a pattern to repeat.)
 */
export const REPORT_TEMPLATES_ROOT = "report-templates" as const

/** The two definition roots share one folder shape; `kind` picks the root. */
export const DefinitionKind = z.enum(["report", "template"])
export type DefinitionKind = z.infer<typeof DefinitionKind>

/** Reserved report-relative file names with special meaning. */
export const MANIFEST_FILE = "report.json" as const
export const DEFAULT_MAIN_FILE = "main.njk" as const
export const DEFAULT_DATA_FILE = "data.json" as const
export const DEFAULT_STYLES_FILE = "styles/main.css" as const
/**
 * Gallery cover image. Lives INSIDE the definition folder so it travels with
 * an export archive and is removed with the report — no orphan cache, no DB
 * row. Generated lazily on first request (see lib/report-studio/preview-image.ts).
 */
export const DEFAULT_PREVIEW_FILE = "preview.png" as const
/** Application-owned root for generated report artifacts. */
export const REPORT_OUTPUT_ROOT = "public/PDF" as const
export const DEFAULT_OUTPUT_DIRECTORY = "reports" as const
export const DEFAULT_FILE_NAME_TEMPLATE = "{reportId}-{timestamp}-{runId}.pdf" as const

/* ------------------------------------------------------------------ *
 * File classification
 * ------------------------------------------------------------------ */

/** A tree node is either a file or a folder. */
export const NodeKind = z.enum(["file", "folder"])
export type NodeKind = z.infer<typeof NodeKind>

/**
 * Editor-facing file type. Drives syntax highlighting AND the file-type-aware
 * Properties panel (WP3 §8.1). `other` is the safe fallback.
 */
export const FileType = z.enum([
  "njk", // Nunjucks template
  "html",
  "css",
  "js",
  "json",
  "markdown",
  "image", // png/jpg/jpeg/gif/svg/webp
  "pdf",
  "other",
])
export type FileType = z.infer<typeof FileType>

/** Extension → FileType. Shared so tree, tabs, and properties agree. */
export const FILE_TYPE_BY_EXT: Record<string, FileType> = {
  njk: "njk",
  html: "html",
  htm: "html",
  css: "css",
  js: "js",
  mjs: "js",
  cjs: "js",
  json: "json",
  md: "markdown",
  markdown: "markdown",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  svg: "image",
  webp: "image",
  pdf: "pdf",
}

/** Classify a file name/path by extension. Folders are not passed here. */
export function fileTypeOf(name: string): FileType {
  const dot = name.lastIndexOf(".")
  if (dot < 0) return "other"
  const ext = name.slice(dot + 1).toLowerCase()
  return FILE_TYPE_BY_EXT[ext] ?? "other"
}

/** File types that open in a preview pane instead of a text editor. */
export function isPreviewOnly(type: FileType): boolean {
  return type === "image" || type === "pdf"
}

/* ------------------------------------------------------------------ *
 * File tree
 * ------------------------------------------------------------------ */

/**
 * A node in a report's file tree. `path` is POSIX and relative to the report
 * root (never absolute, never containing "..").
 */
export interface ReportFileNode {
  /** Base name, e.g. "main.njk" or "components". */
  name: string
  /** Report-relative POSIX path, e.g. "components/header.njk". */
  path: string
  kind: NodeKind
  /** Present when kind === "file". */
  fileType?: FileType
  /** Present when kind === "folder"; recursively nested. */
  children?: ReportFileNode[]
  /** Bytes; present for files. */
  size?: number
  /** ISO timestamp of last modification. */
  modifiedAt?: string
}

export const ReportFileNodeSchema: z.ZodType<ReportFileNode> = z.lazy(() =>
  z.object({
    name: z.string(),
    path: z.string(),
    kind: NodeKind,
    fileType: FileType.optional(),
    children: z.array(ReportFileNodeSchema).optional(),
    size: z.number().optional(),
    modifiedAt: z.string().optional(),
  })
)

/* ------------------------------------------------------------------ *
 * report.json — manifest
 * ------------------------------------------------------------------ */

export const PageFormat = z.enum(["A4", "Letter", "Legal"])
export type PageFormat = z.infer<typeof PageFormat>

export const PageOrientation = z.enum(["portrait", "landscape"])
export type PageOrientation = z.infer<typeof PageOrientation>

/**
 * Pagination / PDF page setup. When `enabled` is false the render pipeline
 * skips the Paged Media layer (single flow, no page counters). The `footer`
 * supports the {page} / {pages} tokens the pipeline substitutes.
 */
export const PaginationConfigSchema = z.object({
  enabled: z.boolean().default(true),
  format: PageFormat.default("A4"),
  orientation: PageOrientation.default("portrait"),
  /** CSS length applied to @page margins, e.g. "20mm". */
  margins: z.string().default("20mm"),
  /** Optional footer template, e.g. "Page {page} of {pages}". */
  footer: z.string().optional(),
})
export type PaginationConfig = z.infer<typeof PaginationConfigSchema>

/**
 * Physical output settings. `directory` is always relative to public/PDF.
 * Filename templates deliberately support only the documented tokens; they
 * are not evaluated as Nunjucks or JavaScript.
 */
export const ReportOutputConfigSchema = z.object({
  directory: z.string().refine((directory) => {
    if (directory.includes("\\") || directory.startsWith("/") || /^[a-zA-Z]:/.test(directory)) return false
    return directory.split("/").every((segment) => segment !== "." && segment !== "..")
  }, "Output directory must be a POSIX path relative to public/PDF.").default(DEFAULT_OUTPUT_DIRECTORY),
  fileNameTemplate: z.string().min(1).max(180).superRefine((template, context) => {
    if (template.includes("/") || template.includes("\\") || template.includes("..")) {
      context.addIssue({ code: "custom", message: "Filename template cannot contain path separators or traversal." })
    }
    const supported = new Set(["reportId", "runId", "date", "time", "timestamp"])
    for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
      if (!supported.has(match[1])) {
        context.addIssue({ code: "custom", message: `Unsupported filename token: {${match[1]}}.` })
      }
    }
  }).default(DEFAULT_FILE_NAME_TEMPLATE),
  collision: z.literal("suffix").default("suffix"),
})
export type ReportOutputConfig = z.infer<typeof ReportOutputConfigSchema>

/** The parsed shape of a report's report.json. */
export const ReportManifestSchema = z.object({
  /** Stable id; equals the report's folder name. */
  id: z.string().min(1),
  /** Human-readable title shown in the Library and editor. */
  name: z.string().min(1),
  /** Render entry file, report-relative. Defaults to main.njk. */
  main: z.string().default(DEFAULT_MAIN_FILE),
  /** Optional shared stylesheet, report-relative. */
  styles: z.string().optional(),
  /** Design-time data file, report-relative. Defaults to data.json. */
  data: z.string().default(DEFAULT_DATA_FILE),
  /** Gallery cover image, report-relative. Defaults to preview.png. */
  preview: z.string().optional(),
  pagination: PaginationConfigSchema.default({
    enabled: true,
    format: "A4",
    orientation: "portrait",
    margins: "20mm",
  }),
  output: ReportOutputConfigSchema.default({
    directory: DEFAULT_OUTPUT_DIRECTORY,
    fileNameTemplate: DEFAULT_FILE_NAME_TEMPLATE,
    collision: "suffix",
  }),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
})
export type ReportManifest = z.infer<typeof ReportManifestSchema>

/** Summary row for the Library listing. */
export interface ReportSummary {
  id: string
  name: string
  updatedAt?: string
  /** Whether report.json parsed cleanly. */
  valid: boolean
}

/** Card on the "New report" screen. `description` comes from the manifest name. */
export interface ReportTemplateSummary {
  id: string
  name: string
}

/* ------------------------------------------------------------------ *
 * Filesystem service API (WP1) — request/response contract
 * ------------------------------------------------------------------ *
 * These shapes are what the server actions / route handlers accept and return
 * and what WP3 calls. Paths are always report-relative POSIX. WP1 owns the
 * path-safety guard that rejects absolute paths, "..", and anything escaping
 * the report folder.
 */

export const RelPath = z
  .string()
  .min(1)
  .refine((p) => !p.startsWith("/") && !p.includes("\\") && !p.split("/").includes(".."), {
    message: "Path must be a report-relative POSIX path without '..' segments.",
  })

export const ReportIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9-_]*$/, {
    message: "Report id must be kebab/snake, lowercase alphanumeric.",
  })

/** GET tree. */
export interface GetTreeRequest {
  reportId: string
}
export interface GetTreeResponse {
  reportId: string
  root: ReportFileNode
  manifest: ReportManifest | null
}

/** Read a single file's contents (text). Binary files return base64 + isBinary. */
export const ReadFileRequestSchema = z.object({
  reportId: ReportIdSchema,
  path: RelPath,
})
export type ReadFileRequest = z.infer<typeof ReadFileRequestSchema>
export interface ReadFileResponse {
  path: string
  fileType: FileType
  /** UTF-8 text for text files; base64 for binary (isBinary === true). */
  content: string
  isBinary: boolean
  size: number
  modifiedAt: string
}

/** Write (create-or-overwrite) a text file. */
export const WriteFileRequestSchema = z.object({
  reportId: ReportIdSchema,
  path: RelPath,
  content: z.string(),
})
export type WriteFileRequest = z.infer<typeof WriteFileRequestSchema>

/** Create a file or folder. */
export const CreateNodeRequestSchema = z.object({
  reportId: ReportIdSchema,
  path: RelPath,
  kind: NodeKind,
  /** Initial contents for a file; ignored for folders. */
  content: z.string().optional(),
})
export type CreateNodeRequest = z.infer<typeof CreateNodeRequestSchema>

/** Rename / move a file or folder. */
export const RenameNodeRequestSchema = z.object({
  reportId: ReportIdSchema,
  from: RelPath,
  to: RelPath,
})
export type RenameNodeRequest = z.infer<typeof RenameNodeRequestSchema>

/** Delete a file or folder (recursive for folders). */
export const DeleteNodeRequestSchema = z.object({
  reportId: ReportIdSchema,
  path: RelPath,
})
export type DeleteNodeRequest = z.infer<typeof DeleteNodeRequestSchema>

/** Uniform mutation result. */
export interface MutationResult {
  ok: boolean
  error?: string
}

/* ------------------------------------------------------------------ *
 * Import / export archive
 * ------------------------------------------------------------------ *
 * A report definition round-trips as a zip:
 *
 *   export.json          <- envelope (this contract)
 *   report/report.json   <- the definition, byte-identical to on-disk
 *   report/main.njk
 *   report/...
 *
 * The envelope is deliberately SEPARATE from report.json: report.json is the
 * report's own contract and must not differ between an imported report and an
 * authored one. Everything that describes the *transfer* lives here instead.
 */

/** Bump when the archive layout changes; the importer rejects what it can't read. */
export const ARCHIVE_SCHEMA_VERSION = 1 as const
export const ARCHIVE_ENVELOPE_FILE = "export.json" as const
/** Every definition file sits under this prefix inside the zip. */
export const ARCHIVE_REPORT_PREFIX = "report/" as const

/**
 * Import limits. An archive is untrusted input, so these are enforced against
 * the DECLARED UNCOMPRESSED size before anything is inflated — checking the
 * compressed size instead is how a zip bomb gets in.
 */
export const ARCHIVE_LIMITS = {
  maxUploadBytes: 25 * 1024 * 1024,
  maxEntries: 500,
  maxFileBytes: 10 * 1024 * 1024,
  maxTotalBytes: 50 * 1024 * 1024,
} as const

/**
 * Extensions an archive may contain — the same set the editor can classify
 * (`FILE_TYPE_BY_EXT`), so an import can never introduce a file the studio
 * itself doesn't understand. Anything else is rejected rather than skipped.
 *
 * NOTE: `js` is on this list because `FILE_TYPE_BY_EXT` has it and reports may
 * carry browser-side chart scripts. Nothing in a report folder is executed
 * server-side today (Nunjucks renders in a report-scoped env). When RS-2 lands
 * `data.js`, importing an archive becomes importing SERVER-EXECUTED code and
 * this boundary must be revisited — see docs/TODO.md RS-2.
 */
export const ARCHIVE_ALLOWED_EXTENSIONS: readonly string[] = Object.keys(FILE_TYPE_BY_EXT)

const Sha256Schema = z.string().regex(/^[a-f0-9]{64}$/, "Checksum must be a hex SHA-256 digest.")

export const ReportArchiveEntrySchema = z.object({
  /** Report-relative POSIX path, i.e. the zip path minus ARCHIVE_REPORT_PREFIX. */
  path: RelPath,
  sizeBytes: z.number().int().nonnegative(),
  sha256: Sha256Schema,
})
export type ReportArchiveEntry = z.infer<typeof ReportArchiveEntrySchema>

export const ReportArchiveEnvelopeSchema = z.object({
  /** Discriminator, so a random zip fails fast with a clear message. */
  kind: z.literal("report-studio-archive"),
  schemaVersion: z.literal(ARCHIVE_SCHEMA_VERSION),
  /** The id the report had when exported; the importer may assign a new one. */
  reportId: ReportIdSchema,
  reportName: z.string().min(1),
  exportedAt: z.string(),
  exportedBy: z.string().optional(),
  appVersion: z.string().optional(),
  files: z.array(ReportArchiveEntrySchema).min(1),
})
export type ReportArchiveEnvelope = z.infer<typeof ReportArchiveEnvelopeSchema>

/** Result of a successful import. */
export interface ImportReportResult {
  id: string
  name: string
  warnings: string[]
}

/* ------------------------------------------------------------------ *
 * Render / PDF pipeline API (WP2)
 * ------------------------------------------------------------------ */

/** Fast, unpaginated HTML preview for the editor (§9). */
export interface RenderPreviewRequest {
  reportId: string
  /** Optional data override; defaults to the report's data.json. */
  data?: unknown
}
export interface RenderPreviewResponse {
  html: string
  /** Non-fatal warnings (missing partial, unknown filter, etc.). */
  warnings: string[]
  error?: string
}

/** Full paginated PDF generation. Honors manifest.pagination. */
export interface GeneratePdfRequest {
  reportId: string
  data?: unknown
}
/** The route returns the PDF bytes; this describes the JSON error channel. */
export interface GeneratePdfError {
  error: string
}

export const RunReportRequestSchema = z.object({
  /** Optional resolved render data; falls back to the report's data.json. */
  data: z.unknown().optional(),
  /** Caller input/provenance retained separately from resolved render data. */
  requestInput: z.unknown().optional(),
})
export type RunReportRequest = z.infer<typeof RunReportRequestSchema>

export const ReportRunErrorStage = z.enum([
  "AUDIT_START",
  "MANIFEST",
  "DATA",
  "RENDER",
  "PDF",
  "STORE",
  "AUDIT_FINALIZE",
  "CLEANUP",
])
export type ReportRunErrorStage = z.infer<typeof ReportRunErrorStage>

export interface ReportRunArtifact {
  /** Server-only filesystem path. Omitted from browser-facing DTOs. */
  absolutePath: string
  /** POSIX path relative to public/PDF. */
  storagePath: string
  relativePath: string
  directory: string
  fileName: string
  /** Static path generated by the physical public/PDF location. */
  generatedPath: string
  /** Authenticated application download route. */
  downloadPath: string
  mimeType: "application/pdf"
  sizeBytes: number
  checksum: string
  pageCount: number
}

interface ReportRunResultBase {
  runId: string
  reportId: string
  startedAt: string
  completedAt: string
  durationMs: number
  warnings: string[]
}

export interface ReportRunSuccess extends ReportRunResultBase {
  status: "SUCCEEDED"
  artifact: ReportRunArtifact
  error: null
}

export interface ReportRunFailure extends ReportRunResultBase {
  status: "FAILED"
  artifact: null
  error: {
    stage: ReportRunErrorStage
    code: string
    message: string
  }
}

export type RunReportResult = ReportRunSuccess | ReportRunFailure

/** Browser-safe result: never reveal the server's absolute filesystem path. */
export type PublicReportRunArtifact = Omit<ReportRunArtifact, "absolutePath">
export type PublicRunReportResult =
  | (Omit<ReportRunSuccess, "artifact"> & { artifact: PublicReportRunArtifact })
  | ReportRunFailure

export function toPublicRunReportResult(result: RunReportResult): PublicRunReportResult {
  if (result.status === "FAILED") return result
  const artifact: PublicReportRunArtifact = {
    storagePath: result.artifact.storagePath,
    relativePath: result.artifact.relativePath,
    directory: result.artifact.directory,
    fileName: result.artifact.fileName,
    generatedPath: result.artifact.generatedPath,
    downloadPath: result.artifact.downloadPath,
    mimeType: result.artifact.mimeType,
    sizeBytes: result.artifact.sizeBytes,
    checksum: result.artifact.checksum,
    pageCount: result.artifact.pageCount,
  }
  return { ...result, artifact }
}

/* ------------------------------------------------------------------ *
 * Properties panel (WP3 §8.1) — file-type variants
 * ------------------------------------------------------------------ *
 * The panel is contextual to the selected file. `kind` selects the variant;
 * fields below are the union each variant may populate. WP3 owns rendering.
 */
export type PropertiesVariant = FileType

export interface FileProperties {
  path: string
  fileType: FileType
  size: number
  modifiedAt: string
  dirty: boolean
}
