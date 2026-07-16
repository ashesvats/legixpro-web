"use client"

/** Report Studio's three-region editor shell. */

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowDown01Icon,
  Delete02Icon,
  Doc02Icon,
  Download01Icon,
  FloppyDiskIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlayIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { deleteReportNode, getReportTree, readReportFile, writeReportFile } from "@/app/(protected)/report-studio/actions"
import type { ReportFileNode, ReportManifest } from "@/lib/report-studio/contract"
import { isPreviewOnly } from "@/lib/report-studio/contract"
import { CodeEditor } from "./CodeEditor"
import { EditorTabs } from "./EditorTabs"
import { FileTree } from "./FileTree"
import { PdfViewer, PreviewViewer } from "./PreviewPane"
import { PreviewOnlyViewer } from "./PreviewOnlyViewer"
import { PropertiesPanel } from "./PropertiesPanel"
import { useReportStudioStore } from "./report-studio-store"
import type { OpenTab } from "./report-studio.types"

export interface ReportEditorClientProps {
  reportId: string
  root: ReportFileNode
  manifest: ReportManifest | null
  canWrite: boolean
  canExport: boolean
}

export function ReportEditorClient({ reportId, root, manifest, canWrite, canExport }: ReportEditorClientProps) {
  const initialize = useReportStudioStore((s) => s.initialize)
  const tabs = useReportStudioStore((s) => s.tabs)
  const activePath = useReportStudioStore((s) => s.activePath)
  const tree = useReportStudioStore((s) => s.tree)
  const storeManifest = useReportStudioStore((s) => s.manifest)
  const setManifest = useReportStudioStore((s) => s.setManifest)
  const openTab = useReportStudioStore((s) => s.openTab)
  const openViewerTab = useReportStudioStore((s) => s.openViewerTab)
  const setTabLoaded = useReportStudioStore((s) => s.setTabLoaded)
  const closeTab = useReportStudioStore((s) => s.closeTab)
  const setActiveTab = useReportStudioStore((s) => s.setActiveTab)
  const updateTabContent = useReportStudioStore((s) => s.updateTabContent)
  const markTabSaved = useReportStudioStore((s) => s.markTabSaved)
  const explorerOpen = useReportStudioStore((s) => s.explorerOpen)
  const selectedExplorerNode = useReportStudioStore((s) => s.selectedExplorerNode)
  const setSelectedExplorerNode = useReportStudioStore((s) => s.setSelectedExplorerNode)
  const setTree = useReportStudioStore((s) => s.setTree)
  const removeTabsUnderPath = useReportStudioStore((s) => s.removeTabsUnderPath)
  const toggleExplorer = useReportStudioStore((s) => s.toggleExplorer)

  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    initialize({ reportId, tree: root, manifest })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId])

  const activeTab = useMemo(() => tabs.find((tab) => tab.path === activePath) ?? null, [tabs, activePath])
  const activeFileTab = activeTab?.kind === "file" ? activeTab : null
  const propertiesTab = useMemo(
    () => selectedExplorerNode?.kind === "file"
      ? tabs.find((tab): tab is OpenTab => tab.kind === "file" && tab.path === selectedExplorerNode.path) ?? null
      : null,
    [selectedExplorerNode, tabs]
  )

  const openFile = useCallback(async (node: ReportFileNode) => {
    if (node.kind !== "file") return
    const existing = useReportStudioStore.getState().tabs.find((tab) => tab.path === node.path)
    if (existing) {
      setActiveTab(node.path)
      return
    }
    const placeholder: OpenTab = {
      kind: "file",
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
      setTabLoaded(node.path, { fileType: res.fileType, isBinary: res.isBinary, content: res.content, size: res.size, modifiedAt: res.modifiedAt })
    } catch (error) {
      toast.error(`Could not open ${node.name}`, { description: error instanceof Error ? error.message : undefined })
      closeTab(node.path)
    }
  }, [reportId, openTab, setTabLoaded, setActiveTab, closeTab])

  const saveAllDirtyTabs = useCallback(async () => {
    if (saving || !canWrite) return
    const dirtyTabs = useReportStudioStore.getState().tabs.filter(
      (tab): tab is OpenTab => tab.kind === "file" && tab.dirty && !tab.isBinary && !tab.loading
    )
    if (dirtyTabs.length === 0) return
    setSaving(true)
    const results = await Promise.allSettled(dirtyTabs.map(async (tab) => {
      const result = await writeReportFile({ reportId, path: tab.path, content: tab.content })
      if (!result.ok) throw new Error(result.error)
      markTabSaved(tab.path, new Date().toISOString())
    }))
    setSaving(false)
    const failures = results.filter((result) => result.status === "rejected")
    if (failures.length > 0) {
      toast.error(`Could not save ${failures.length} file${failures.length === 1 ? "" : "s"}`)
    } else {
      toast.success(`Saved ${dirtyTabs.length} file${dirtyTabs.length === 1 ? "" : "s"}`)
    }
  }, [canWrite, markTabSaved, reportId, saving])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        void saveAllDirtyTabs()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [saveAllDirtyTabs])

  async function confirmDelete() {
    if (!selectedExplorerNode || !canWrite) return
    setDeleting(true)
    try {
      const result = await deleteReportNode({ reportId, path: selectedExplorerNode.path })
      if (!result.ok) {
        toast.error("Delete failed", { description: result.error })
        return
      }
      removeTabsUnderPath(selectedExplorerNode.path)
      const refreshed = await getReportTree(reportId)
      setTree(refreshed.root)
      setSelectedExplorerNode(null)
      toast.success("Deleted", { description: selectedExplorerNode.path })
      setDeleteOpen(false)
    } catch (error) {
      toast.error("Delete failed", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setDeleting(false)
    }
  }

  const dirtyCount = tabs.filter((tab) => tab.kind === "file" && tab.dirty).length

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <nav className="flex w-11 shrink-0 flex-col items-center gap-1 border-r bg-muted/30 py-2" aria-label="Report Studio actions">
        <Button variant="ghost" size="icon" className="size-8" title={explorerOpen ? "Hide explorer" : "Show explorer"} onClick={toggleExplorer}>
          <HugeiconsIcon icon={explorerOpen ? PanelLeftCloseIcon : PanelLeftOpenIcon} size={17} strokeWidth={2} />
        </Button>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" className="size-8" title="Save all dirty files" disabled={!canWrite || saving || dirtyCount === 0} onClick={() => void saveAllDirtyTabs()}>
          <HugeiconsIcon icon={FloppyDiskIcon} size={17} strokeWidth={2} />
        </Button>
        <Button variant="ghost" size="icon" className="size-8" title="Remove selected Explorer item" disabled={!canWrite || !selectedExplorerNode} onClick={() => setDeleteOpen(true)}>
          <HugeiconsIcon icon={Delete02Icon} size={17} strokeWidth={2} />
        </Button>
        <Button variant="ghost" size="icon" className="size-8" title="Preview" onClick={() => openViewerTab("preview")}>
          <HugeiconsIcon icon={PlayIcon} size={17} strokeWidth={2} />
        </Button>
        <Button variant="ghost" size="icon" className="size-8" title="Generate PDF" disabled={!canExport} onClick={() => openViewerTab("pdf")}>
          <HugeiconsIcon icon={Download01Icon} size={17} strokeWidth={2} />
        </Button>
      </nav>

      {explorerOpen && tree ? (
        <aside className="flex w-64 shrink-0 flex-col border-r" aria-label="Explorer">
          <Collapsible defaultOpen className="border-b">
            <CollapsibleTrigger className="flex w-full items-center gap-1 px-2 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground hover:bg-accent/50">
              <HugeiconsIcon icon={ArrowDown01Icon} size={13} strokeWidth={2} /> Files
            </CollapsibleTrigger>
            <CollapsibleContent className="max-h-[55vh] overflow-auto">
              <FileTree reportId={reportId} root={tree} activePath={activePath} selectedPath={selectedExplorerNode?.path ?? null} canWrite={canWrite} onOpenFile={openFile} onSelectNode={setSelectedExplorerNode} />
            </CollapsibleContent>
          </Collapsible>
          <Collapsible defaultOpen className="min-h-0 flex-1">
            <CollapsibleTrigger className="flex w-full items-center gap-1 border-b px-2 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground hover:bg-accent/50">
              <HugeiconsIcon icon={ArrowDown01Icon} size={13} strokeWidth={2} /> Properties
            </CollapsibleTrigger>
            <CollapsibleContent className="h-full overflow-auto">
              <PropertiesPanel reportId={reportId} tab={propertiesTab} manifest={storeManifest} onManifestSaved={setManifest} onPrettifyJson={(path, formatted) => updateTabContent(path, formatted)} />
            </CollapsibleContent>
          </Collapsible>
        </aside>
      ) : null}

      <main className="flex min-w-0 flex-1 flex-col">
        <EditorTabs tabs={tabs} activePath={activePath} onSelect={setActiveTab} onClose={closeTab} />
        <div className="min-h-0 flex-1">
          <WorkspaceCanvas activeTab={activeTab} reportId={reportId} onChange={updateTabContent} />
        </div>
        <div className="flex h-6 shrink-0 items-center justify-between border-t bg-muted/40 px-3 text-xs text-muted-foreground">
          <span>{activeFileTab ? activeFileTab.path : activeTab?.name ?? "No file selected"}</span>
          <span className="flex items-center gap-3">{activeFileTab ? <span className="uppercase">{activeFileTab.fileType}</span> : null}<span>{dirtyCount > 0 ? `${dirtyCount} unsaved` : "All changes saved"}</span></span>
        </div>
      </main>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Delete {selectedExplorerNode?.kind === "folder" ? "folder" : "file"}?</DialogTitle><DialogDescription>{selectedExplorerNode?.path}{selectedExplorerNode?.kind === "folder" ? " and everything inside it will be removed." : " will be removed."} This cannot be undone.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function EmptyWorkspace() {
  return <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground"><HugeiconsIcon icon={Doc02Icon} size={28} strokeWidth={1.5} /><p className="text-sm">Select a file from the explorer to start editing.</p></div>
}

function ViewerLoading({ label }: { label: string }) {
  return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{label}</div>
}

function WorkspaceCanvas({ activeTab, reportId, onChange }: { activeTab: ReturnType<typeof useReportStudioStore.getState>["tabs"][number] | null; reportId: string; onChange: (path: string, content: string) => void }) {
  if (!activeTab) return <EmptyWorkspace />
  if (activeTab.kind === "preview") return <PreviewViewer reportId={reportId} refreshVersion={activeTab.refreshVersion} />
  if (activeTab.kind === "pdf") return <PdfViewer reportId={reportId} refreshVersion={activeTab.refreshVersion} />
  if (activeTab.loading) return <ViewerLoading label="Loading…" />
  if (activeTab.isBinary || isPreviewOnly(activeTab.fileType)) return <PreviewOnlyViewer reportId={reportId} tab={activeTab} />
  return <CodeEditor path={activeTab.path} value={activeTab.content} fileType={activeTab.fileType} onChange={(value) => onChange(activeTab.path, value)} />
}
