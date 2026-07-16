/**
 * Report Studio — WP3 editor-local types.
 *
 * Colocated with the editor UI (per AGENTS.md: feature-only types live with the
 * feature). Imports the frozen shared contract from lib/report-studio/contract
 * and layers editor-only concerns (open tabs, dirty tracking) on top.
 */

import type { FileType } from "@/lib/report-studio/contract"

/** A filesystem-backed file open in the tab bar. */
export interface OpenTab {
  kind: "file"
  /** Report-relative POSIX path; also the tab's stable key. */
  path: string
  /** Base file name for tab label. */
  name: string
  fileType: FileType
  /** Binary files (image/pdf) render in a preview pane, not CodeMirror. */
  isBinary: boolean
  /** Current editor buffer (UTF-8 text) or base64 (binary). */
  content: string
  /** Last-saved content, used to derive `dirty`. */
  originalContent: string
  dirty: boolean
  size: number
  modifiedAt: string
  /** True while the initial read is in flight. */
  loading: boolean
  /** Set when the read or a save failed. */
  error?: string
}

export type ViewerTabKind = "preview" | "pdf"

interface ViewerTabBase {
  refreshVersion: number
}

/** Reusable workspace views; neither is backed by an Explorer entry. */
export type ViewerTab =
  | (ViewerTabBase & { kind: "preview"; path: "viewer:preview"; name: "Preview" })
  | (ViewerTabBase & { kind: "pdf"; path: "viewer:pdf"; name: "PDF" })

export type WorkspaceTab = OpenTab | ViewerTab

/**
 * Local-only draft fields for the image Properties panel variant (alt text,
 * display width). Not part of the frozen contract — no persistence location
 * is defined yet, so these are editor-session-only until a future contract
 * revision adds a place to store them.
 */
export interface ImagePropertiesDraft {
  altText: string
  displayWidth: string
}
