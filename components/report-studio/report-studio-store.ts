"use client"

/**
 * Report Studio — editor Zustand store.
 *
 * Owns the open-tabs list + dirty state, the current file tree / manifest
 * snapshot, and the explorer/properties panel visibility. `ReportEditorClient`
 * calls `initialize` once per report on mount (and again if the route's
 * reportId changes) so the store never leaks state across reports.
 */

import { create } from "zustand"
import type { ReportFileNode, ReportManifest } from "@/lib/report-studio/contract"
import type { OpenTab, ViewerTab, ViewerTabKind, WorkspaceTab } from "./report-studio.types"

interface ReportStudioState {
  reportId: string | null
  tree: ReportFileNode | null
  manifest: ReportManifest | null
  tabs: WorkspaceTab[]
  activePath: string | null
  explorerOpen: boolean
  selectedExplorerNode: ReportFileNode | null

  initialize: (input: {
    reportId: string
    tree: ReportFileNode
    manifest: ReportManifest | null
  }) => void
  setTree: (tree: ReportFileNode) => void
  setManifest: (manifest: ReportManifest | null) => void

  openTab: (tab: OpenTab) => void
  openViewerTab: (kind: ViewerTabKind) => void
  setTabLoaded: (
    path: string,
    data: Pick<OpenTab, "fileType" | "isBinary" | "content" | "size" | "modifiedAt">
  ) => void
  closeTab: (path: string) => void
  setActiveTab: (path: string) => void
  updateTabContent: (path: string, content: string) => void
  setTabError: (path: string, error: string | undefined) => void
  markTabSaved: (path: string, modifiedAt: string) => void
  renameTabPath: (from: string, to: string) => void
  removeTabsUnderPath: (path: string) => void
  setSelectedExplorerNode: (node: ReportFileNode | null) => void

  toggleExplorer: () => void
}

export const useReportStudioStore = create<ReportStudioState>((set, get) => ({
  reportId: null,
  tree: null,
  manifest: null,
  tabs: [],
  activePath: null,
  explorerOpen: true,
  selectedExplorerNode: null,

  initialize: ({ reportId, tree, manifest }) =>
    set({ reportId, tree, manifest, tabs: [], activePath: null, selectedExplorerNode: null }),

  setTree: (tree) => set({ tree }),
  setManifest: (manifest) => set({ manifest }),

  openTab: (tab) => {
    const existing = get().tabs.find((t) => t.path === tab.path)
    if (existing) {
      set({ activePath: tab.path })
      return
    }
    set((state) => ({ tabs: [...state.tabs, tab], activePath: tab.path }))
  },

  openViewerTab: (kind) => {
    const path = `viewer:${kind}` as const
    const existing = get().tabs.find((tab) => tab.path === path)
    if (existing && existing.kind !== "file") {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.kind !== "file" && tab.path === path
            ? { ...tab, refreshVersion: tab.refreshVersion + 1 }
            : tab
        ),
        activePath: path,
      }))
      return
    }
    const viewerTab: ViewerTab = kind === "preview"
      ? { kind: "preview", path: "viewer:preview", name: "Preview", refreshVersion: 0 }
      : { kind: "pdf", path: "viewer:pdf", name: "PDF", refreshVersion: 0 }
    set((state) => ({
      tabs: [
        ...state.tabs,
        viewerTab,
      ],
      activePath: path,
    }))
  },

  // Fill in a placeholder tab once its content has been read from the server.
  // Must be a distinct action from openTab, which intentionally no-ops when a
  // tab for the path already exists.
  setTabLoaded: (path, data) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.kind === "file" && t.path === path
          ? {
              ...t,
              ...data,
              originalContent: data.content,
              dirty: false,
              loading: false,
              error: undefined,
            }
          : t
      ),
    })),

  closeTab: (path) => {
    const { tabs, activePath } = get()
    const idx = tabs.findIndex((t) => t.path === path)
    if (idx === -1) return
    const nextTabs = tabs.filter((t) => t.path !== path)
    let nextActive = activePath
    if (activePath === path) {
      const fallback = nextTabs[idx] ?? nextTabs[idx - 1]
      nextActive = fallback?.path ?? null
    }
    set({ tabs: nextTabs, activePath: nextActive })
  },

  setActiveTab: (path) => set({ activePath: path }),

  updateTabContent: (path, content) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.kind === "file" && t.path === path ? { ...t, content, dirty: content !== t.originalContent } : t
      ),
    })),

  setTabError: (path, error) =>
    set((state) => ({
      tabs: state.tabs.map((t) => (t.kind === "file" && t.path === path ? { ...t, error, loading: false } : t)),
    })),

  markTabSaved: (path, modifiedAt) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.kind === "file" && t.path === path
          ? { ...t, originalContent: t.content, dirty: false, modifiedAt, error: undefined }
          : t
      ),
    })),

  renameTabPath: (from, to) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.kind === "file" && t.path === from ? { ...t, path: to, name: to.split("/").pop() ?? to } : t
      ),
      activePath: state.activePath === from ? to : state.activePath,
    })),

  removeTabsUnderPath: (path) =>
    set((state) => {
      const nextTabs = state.tabs.filter(
        (t) => t.kind !== "file" || (t.path !== path && !t.path.startsWith(`${path}/`))
      )
      const activeStillOpen = nextTabs.some((t) => t.path === state.activePath)
      return {
        tabs: nextTabs,
        activePath: activeStillOpen ? state.activePath : nextTabs[0]?.path ?? null,
      }
    }),

  toggleExplorer: () => set((state) => ({ explorerOpen: !state.explorerOpen })),
  setSelectedExplorerNode: (node) => set({ selectedExplorerNode: node }),
}))
