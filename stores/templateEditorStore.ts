import { create } from "zustand";
import type { TemplateStatusView } from "@/app/actions/template_actions";
import type { DslAst, DslNode } from "@/components/template/editor/dsl/types";
import { buildPipeline } from "@/components/template/editor/template-workbench.pipeline";
import type { PipelineState } from "@/components/template/editor/template-workbench.pipeline";
import type { SearchMode, SidebarTabId, VersionSlot } from "@/components/template/editor/template-workbench.types";

type EditorMode = "edit" | "review";

type EditorDraft = {
    source: string;
    dataSource: string;
};

export type PdfOption = "standard" | "high-quality" | "compressed";

export type TemplateSettings = {
    pdfPassword: string;
    storageFolder: string;
    pdfOption: PdfOption;
};

type TemplateEditorStoreInit = {
    source: string;
    dataSource: string;
    status: TemplateStatusView;
    version: number;
};

export type TemplateEditorStoreState = {
    draft: EditorDraft;
    mode: EditorMode;
    workflowStatus: TemplateStatusView;
    version: number;
    selectedVersionSlot: VersionSlot;
    isEditing: boolean;
    statusMessage: string;
    isMutating: boolean;
    zoom: string;
    wrapEnabled: boolean;
    sidebarCollapsed: boolean;
    activeSidebarTab: SidebarTabId;
    searchOpen: boolean;
    searchMode: SearchMode;
    searchTerm: string;
    replaceTerm: string;
    activeMatchIndex: number;
    cursorPosition: { line: number; column: number };
    pipeline: PipelineState;
    lastGoodAst: DslAst;
    settings: TemplateSettings;
    selectedNode: DslNode | null;

    initialize: (payload: TemplateEditorStoreInit) => void;
    setMode: (mode: EditorMode) => void;
    setWorkflowStatus: (status: TemplateStatusView) => void;
    setVersion: (version: number) => void;
    setSelectedVersionSlot: (slot: VersionSlot) => void;
    setIsEditing: (value: boolean) => void;
    setStatusMessage: (message: string) => void;
    setIsMutating: (value: boolean) => void;
    setZoom: (value: string) => void;
    setWrapEnabled: (value: boolean) => void;
    setSidebarCollapsed: (value: boolean) => void;
    setActiveSidebarTab: (tab: SidebarTabId) => void;
    setSearchOpen: (value: boolean) => void;
    setSearchMode: (mode: SearchMode) => void;
    setSearchTerm: (term: string) => void;
    setReplaceTerm: (term: string) => void;
    setActiveMatchIndex: (index: number) => void;
    setCursorPosition: (position: { line: number; column: number }) => void;
    setDraft: (updater: (draft: EditorDraft) => EditorDraft) => void;
    setSource: (source: string) => void;
    setPipeline: (pipeline: PipelineState) => void;
    setSettings: (settings: Partial<TemplateSettings>) => void;
    setSelectedNode: (node: DslNode | null) => void;
};

const initialSource = "";
const initialDataSource = "{}";
const initialPipeline = buildPipeline(initialSource, initialDataSource);

const initialState = {
    draft: { source: initialSource, dataSource: initialDataSource },
    mode: "edit" as EditorMode,
    workflowStatus: "draft" as TemplateStatusView,
    version: 1,
    selectedVersionSlot: "current" as VersionSlot,
    isEditing: true,
    statusMessage: "Last saved 2m ago",
    isMutating: false,
    zoom: "85",
    wrapEnabled: true,
    sidebarCollapsed: false,
    activeSidebarTab: "template" as SidebarTabId,
    searchOpen: false,
    searchMode: "search" as SearchMode,
    searchTerm: "",
    replaceTerm: "",
    activeMatchIndex: 0,
    cursorPosition: { line: 1, column: 1 },
    pipeline: initialPipeline,
    lastGoodAst: initialPipeline.ast,
    settings: { pdfPassword: "", storageFolder: "", pdfOption: "standard" as const },
    selectedNode: null,
};

export const useTemplateEditorStore = create<TemplateEditorStoreState>((set) => ({
    ...initialState,

    initialize: ({ source, dataSource, status, version }) => {
        const pipeline = buildPipeline(source, dataSource);
        set({
            ...initialState,
            draft: { source, dataSource },
            workflowStatus: status,
            version,
            isEditing: true,
            pipeline,
            lastGoodAst: pipeline.ast,
        });
    },

    setMode: (mode) => set({ mode }),
    setWorkflowStatus: (workflowStatus) => set({ workflowStatus }),
    setVersion: (version) => set({ version }),
    setSelectedVersionSlot: (selectedVersionSlot) => set({ selectedVersionSlot }),
    setIsEditing: (isEditing) => set({ isEditing }),
    setStatusMessage: (statusMessage) => set({ statusMessage }),
    setIsMutating: (isMutating) => set({ isMutating }),
    setZoom: (zoom) => set({ zoom }),
    setWrapEnabled: (wrapEnabled) => set({ wrapEnabled }),
    setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    setActiveSidebarTab: (activeSidebarTab) => set({ activeSidebarTab }),
    setSearchOpen: (searchOpen) => set({ searchOpen }),
    setSearchMode: (searchMode) => set({ searchMode }),
    setSearchTerm: (searchTerm) => set({ searchTerm }),
    setReplaceTerm: (replaceTerm) => set({ replaceTerm }),
    setActiveMatchIndex: (activeMatchIndex) => set({ activeMatchIndex }),
    setCursorPosition: (cursorPosition) => set({ cursorPosition }),

    setDraft: (updater) =>
        set((state) => ({
            draft: updater(state.draft),
        })),

    setSource: (source) =>
        set((state) => ({
            draft: { ...state.draft, source },
        })),

    setPipeline: (pipeline) =>
        set((state) => ({
            pipeline,
            lastGoodAst: pipeline.diagnostics.some((diagnostic) => diagnostic.severity === "error")
                ? state.lastGoodAst
                : pipeline.ast,
        })),

    setSettings: (partial) =>
        set((state) => ({
            settings: { ...state.settings, ...partial },
        })),
    setSelectedNode: (selectedNode) => set({ selectedNode }),
}));
