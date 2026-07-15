"use client"

/**
 * Report Studio — editor shell (plan §8, §12 WP3).
 *
 * IDE-style layout: activity rail, explorer (file tree), multi-file tabs with
 * saved/unsaved dots, CodeMirror (or an image/pdf preview pane for
 * `isPreviewOnly` types), a file-type-aware Properties panel, and a status
 * bar. Preview + "Generate PDF" call WP2's route handlers.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Doc02Icon,
  Download01Icon,
  FloppyDiskIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PlayIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { readReportFile, writeReportFile } from "@/app/(protected)/report-studio/actions"
import type { ReportFileNode, ReportManifest } from "@/lib/report-studio/contract"
import { isPreviewOnly } from "@/lib/report-studio/contract"
import { CodeEditor } from "./CodeEditor"
import { EditorTabs } from "./EditorTabs"
import { FileTree } from "./FileTree"
import { generateReportPdf, PreviewPane } from "./PreviewPane"
import { PreviewOnlyViewer } from "./PreviewOnlyViewer"
import { PropertiesPanel } from "./PropertiesPanel"
import { useReportStudioStore } from "./report-studio-store"
import type { OpenTab } from "./report-studio.types"

export interface ReportEditorClientProps {
  reportId: string
  root: ReportFileNode
  manifest: ReportManifest | null
}

export function ReportEditorClient({ reportId, root, manifest }: ReportEditorClientProps) {
  const initialize = useReportStudioStore((s) => s.initialize)
  const tabs = useReportStudioStore((s) => s.tabs)
  const activePath = useReportStudioStore((s) => s.activePath)
  const tree = useReportStudioStore((s) => s.tree)
  const storeManifest = useReportStudioStore((s) => s.manifest)
  const setManifest = useReportStudioStore((s) => s.setManifest)
  const openTab = useReportStudioStore((s) => s.openTab)
  const setTabLoaded = useReportStudioStore((s) => s.setTabLoaded)
  const closeTab = useReportStudioStore((s) => s.closeTab)
  const setActiveTab = useReportStudioStore((s) => s.setActiveTab)
  const updateTabContent = useReportStudioStore((s) => s.updateTabContent)
  const markTabSaved = useReportStudioStore((s) => s.markTabSaved)
  const explorerOpen = useReportStudioStore((s) => s.explorerOpen)
  const propertiesOpen = useReportStudioStore((s) => s.propertiesOpen)
  const toggleExplorer = useReportStudioStore((s) => s.toggleExplorer)
  const toggleProperties = useReportStudioStore((s) => s.toggleProperties)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [generatingPdf, setGeneratingPdf] = useState(false)

  useEffect(() => {
    initialize({ reportId, tree: root, manifest })
    // Re-initialize whenever the route's reportId changes so a previous
    // report's tabs never leak into a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId])

  const activeTab = useMemo<OpenTab | null>(
    () => tabs.find((t) => t.path === activePath) ?? null,
    [tabs, activePath]
  )

  const openFile = useCallback(
    async (node: ReportFileNode) => {
      if (node.kind !== "file") return
      const existing = tabs.find((t) => t.path === node.path)
      if (existing) {
        setActiveTab(node.path)
        return
      }

      const placeholder: OpenTab = {
        path: node.path,
        name: node.name,
        fileType: node.fileType ?? "other",
        isBinary: false,
        content: "",
        originalContent: "",
        dirty: false,
        size: node.size ?? 0,
        modifiedAt: node.modifiedAt ?? "",
        loading: true,
      }
      openTab(placeholder)

      try {
        const res = await readReportFile({ reportId, path: node.path })
        setTabLoaded(node.path, {
          fileType: res.fileType,
          isBinary: res.isBinary,
          content: res.content,
          size: res.size,
          modifiedAt: res.modifiedAt,
        })
      } catch (error) {
        toast.error(`Could not open ${node.name}`, {
          description: error instanceof Error ? error.message : undefined,
        })
        closeTab(node.path)
      }
    },
    [reportId, tabs, openTab, setTabLoaded, setActiveTab, closeTab]
  )

  const saveTab = useCallback(
    async (path: string) => {
      const tab = tabs.find((t) => t.path === path)
      if (!tab || tab.isBinary || !tab.dirty || saving) return
      setSaving(true)
      try {
        const result = await writeReportFile({ reportId, path, content: tab.content })
        if (!result.ok) {
          toast.error("Save failed", { description: result.error })
          return
        }
        markTabSaved(path, new Date().toISOString())
        toast.success("Saved", { description: path })
      } catch (error) {
        toast.error("Save failed", { description: error instanceof Error ? error.message : undefined })
      } finally {
        setSaving(false)
      }
    },
    [reportId, tabs, saving, markTabSaved]
  )

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const isSaveShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"
      if (isSaveShortcut && activePath) {
        e.preventDefault()
        void saveTab(activePath)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [activePath, saveTab])

  async function handleGeneratePdf() {
    setGeneratingPdf(true)
    try {
      await generateReportPdf(reportId)
    } finally {
      setGeneratingPdf(false)
    }
  }

  const dirtyCount = tabs.filter((t) => t.dirty).length

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Activity rail */}
      <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-r bg-muted/30 py-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          title={explorerOpen ? "Hide explorer" : "Show explorer"}
          onClick={toggleExplorer}
        >
          <HugeiconsIcon icon={explorerOpen ? PanelLeftCloseIcon : PanelLeftOpenIcon} size={17} strokeWidth={2} />
        </Button>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          title="Preview"
          onClick={() => setPreviewOpen(true)}
        >
          <HugeiconsIcon icon={PlayIcon} size={17} strokeWidth={2} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          title={propertiesOpen ? "Hide properties" : "Show properties"}
          onClick={toggleProperties}
        >
          <HugeiconsIcon icon={propertiesOpen ? PanelRightCloseIcon : PanelRightOpenIcon} size={17} strokeWidth={2} />
        </Button>
      </div>

      {/* Explorer */}
      {explorerOpen && tree ? (
        <div className="w-64 shrink-0 border-r">
          <FileTree reportId={reportId} root={tree} activePath={activePath} onOpenFile={openFile} />
        </div>
      ) : null}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center justify-between border-b px-3">
          <span className="truncate text-sm font-medium text-foreground">
            {storeManifest?.name ?? reportId}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!activeTab?.dirty || saving}
              onClick={() => activePath && void saveTab(activePath)}
            >
              <HugeiconsIcon icon={FloppyDiskIcon} size={14} strokeWidth={2} />
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
              <HugeiconsIcon icon={PlayIcon} size={14} strokeWidth={2} />
              Preview
            </Button>
            <Button size="sm" disabled={generatingPdf} onClick={() => void handleGeneratePdf()}>
              <HugeiconsIcon icon={Download01Icon} size={14} strokeWidth={2} />
              {generatingPdf ? "Generating…" : "Generate PDF"}
            </Button>
          </div>
        </div>

        <EditorTabs
          tabs={tabs}
          activePath={activePath}
          onSelect={setActiveTab}
          onClose={closeTab}
        />

        <div className="min-h-0 flex-1">
          {!activeTab ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <HugeiconsIcon icon={Doc02Icon} size={28} strokeWidth={1.5} />
              <p className="text-sm">Select a file from the explorer to start editing.</p>
            </div>
          ) : activeTab.loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Loading…
            </div>
          ) : activeTab.isBinary || isPreviewOnly(activeTab.fileType) ? (
            <PreviewOnlyViewer reportId={reportId} tab={activeTab} />
          ) : (
            <CodeEditor
              path={activeTab.path}
              value={activeTab.content}
              fileType={activeTab.fileType}
              onChange={(value) => updateTabContent(activeTab.path, value)}
            />
          )}
        </div>

        <div className="flex h-6 shrink-0 items-center justify-between border-t bg-muted/40 px-3 text-xs text-muted-foreground">
          <span>{activeTab ? activeTab.path : "No file selected"}</span>
          <span className="flex items-center gap-3">
            {activeTab ? <span className="uppercase">{activeTab.fileType}</span> : null}
            <span>{dirtyCount > 0 ? `${dirtyCount} unsaved` : "All changes saved"}</span>
          </span>
        </div>
      </div>

      {/* Properties */}
      {propertiesOpen ? (
        <div className="w-72 shrink-0 border-l">
          <PropertiesPanel
            reportId={reportId}
            tab={activeTab}
            manifest={storeManifest}
            onManifestSaved={setManifest}
            onPrettifyJson={(path, formatted) => updateTabContent(path, formatted)}
          />
        </div>
      ) : null}

      <PreviewPane reportId={reportId} open={previewOpen} onOpenChange={setPreviewOpen} />
    </div>
  )
}
