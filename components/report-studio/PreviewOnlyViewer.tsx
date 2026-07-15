"use client"

/**
 * Report Studio — main-pane viewer for `isPreviewOnly` file types (image/pdf).
 * These never open in CodeMirror; the tab content area renders them directly
 * from the public reports mount (`public/reports/<reportId>/...`).
 */

import type { OpenTab } from "./report-studio.types"

export interface PreviewOnlyViewerProps {
  reportId: string
  tab: OpenTab
}

export function PreviewOnlyViewer({ reportId, tab }: PreviewOnlyViewerProps) {
  const src = `/reports/${reportId}/${tab.path}`

  if (tab.fileType === "image") {
    return (
      <div className="flex h-full min-h-0 items-center justify-center overflow-auto bg-muted p-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary report-owned asset, not a Next-optimized image */}
        <img src={src} alt={tab.name} className="max-h-full max-w-full object-contain shadow-sm" />
      </div>
    )
  }

  return (
    <div className="h-full min-h-0 bg-muted">
      <iframe title={tab.name} src={src} className="h-full w-full border-0 bg-white" />
    </div>
  )
}
