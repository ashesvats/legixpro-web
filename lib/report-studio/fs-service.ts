/**
 * Report Studio — filesystem service (WP1).
 *
 * Low-level, pure server-side Node `fs/promises` layer. No auth here — that
 * lives in `app/(protected)/report-studio/actions.ts`, which validates input
 * with the contract schemas and calls through to this module.
 *
 * All paths are resolved via `lib/report-studio/paths.ts` so nothing here
 * can read/write outside a report's own folder.
 */

import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import {
  fileTypeOf,
  isPreviewOnly,
  type FileType,
  type ReadFileResponse,
  type ReportFileNode,
} from "@/lib/report-studio/contract"
import { resolveReportPath, resolveReportRoot, toReportRelativePath } from "@/lib/report-studio/paths"

export class FsServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "FsServiceError"
  }
}

async function pathExists(absolutePath: string): Promise<boolean> {
  try {
    await stat(absolutePath)
    return true
  } catch {
    return false
  }
}

/** Recursively build the file tree for a report, rooted at the report folder. */
export async function buildFileTree(reportId: string): Promise<ReportFileNode> {
  const reportRoot = resolveReportRoot(reportId)

  if (!(await pathExists(reportRoot))) {
    throw new FsServiceError(`Report "${reportId}" does not exist.`)
  }

  async function readDirNode(absoluteDir: string, name: string): Promise<ReportFileNode> {
    const entries = await readdir(absoluteDir, { withFileTypes: true })
    const children: ReportFileNode[] = []

    for (const entry of entries) {
      const childAbsolute = path.join(absoluteDir, entry.name)
      if (entry.isDirectory()) {
        children.push(await readDirNode(childAbsolute, entry.name))
      } else if (entry.isFile()) {
        const fileStat = await stat(childAbsolute)
        children.push({
          name: entry.name,
          path: toReportRelativePath(reportId, childAbsolute),
          kind: "file",
          fileType: fileTypeOf(entry.name),
          size: fileStat.size,
          modifiedAt: fileStat.mtime.toISOString(),
        })
      }
    }

    // Folders first, then files, both alphabetical.
    children.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1
      return a.name.localeCompare(b.name)
    })

    return {
      name,
      path: toReportRelativePath(reportId, absoluteDir),
      kind: "folder",
      children,
    }
  }

  const rootStat = await stat(reportRoot)
  if (!rootStat.isDirectory()) {
    throw new FsServiceError(`Report "${reportId}" root is not a directory.`)
  }

  return readDirNode(reportRoot, reportId)
}

/** Read a single file's contents. Binary files (image/pdf) are returned as base64. */
export async function readReportFileContent(
  reportId: string,
  relPath: string
): Promise<ReadFileResponse> {
  const absolutePath = resolveReportPath(reportId, relPath)

  let fileStat
  try {
    fileStat = await stat(absolutePath)
  } catch {
    throw new FsServiceError(`File not found: ${relPath}`)
  }

  if (!fileStat.isFile()) {
    throw new FsServiceError(`Not a file: ${relPath}`)
  }

  const type: FileType = fileTypeOf(path.basename(absolutePath))
  const isBinary = isPreviewOnly(type)

  if (isBinary) {
    const buffer = await readFile(absolutePath)
    return {
      path: relPath,
      fileType: type,
      content: buffer.toString("base64"),
      isBinary: true,
      size: fileStat.size,
      modifiedAt: fileStat.mtime.toISOString(),
    }
  }

  const text = await readFile(absolutePath, "utf8")
  return {
    path: relPath,
    fileType: type,
    content: text,
    isBinary: false,
    size: fileStat.size,
    modifiedAt: fileStat.mtime.toISOString(),
  }
}

/** Write (create-or-overwrite) a text file, creating parent folders as needed. */
export async function writeReportFileContent(
  reportId: string,
  relPath: string,
  content: string
): Promise<void> {
  const absolutePath = resolveReportPath(reportId, relPath)
  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, content, "utf8")
}

/** Create a new file or folder. Fails if the target already exists. */
export async function createReportNode(
  reportId: string,
  relPath: string,
  kind: "file" | "folder",
  content?: string
): Promise<void> {
  const absolutePath = resolveReportPath(reportId, relPath)

  if (await pathExists(absolutePath)) {
    throw new FsServiceError(`"${relPath}" already exists.`)
  }

  if (kind === "folder") {
    await mkdir(absolutePath, { recursive: true })
    return
  }

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, content ?? "", "utf8")
}

/** Rename or move a file or folder within the report. */
export async function renameReportNode(reportId: string, from: string, to: string): Promise<void> {
  const fromAbsolute = resolveReportPath(reportId, from)
  const toAbsolute = resolveReportPath(reportId, to)

  if (!(await pathExists(fromAbsolute))) {
    throw new FsServiceError(`"${from}" does not exist.`)
  }
  if (await pathExists(toAbsolute)) {
    throw new FsServiceError(`"${to}" already exists.`)
  }

  await mkdir(path.dirname(toAbsolute), { recursive: true })
  await rename(fromAbsolute, toAbsolute)
}

/** Delete a file or folder (recursive for folders). */
export async function deleteReportNode(reportId: string, relPath: string): Promise<void> {
  const absolutePath = resolveReportPath(reportId, relPath)

  if (!(await pathExists(absolutePath))) {
    throw new FsServiceError(`"${relPath}" does not exist.`)
  }

  await rm(absolutePath, { recursive: true, force: true })
}

/** Ensure a report's root folder exists (used by library.ts when scaffolding). */
export async function ensureReportRoot(reportId: string): Promise<string> {
  const reportRoot = resolveReportRoot(reportId)
  await mkdir(reportRoot, { recursive: true })
  return reportRoot
}

/** True if a report folder exists on disk. */
export async function reportExists(reportId: string): Promise<boolean> {
  const reportRoot = resolveReportRoot(reportId)
  return pathExists(reportRoot)
}
