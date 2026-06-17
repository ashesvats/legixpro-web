import { create } from "zustand";
import type { TemplateStatusView } from "@/app/actions/template_actions";
import type { DslAst, DslNode } from "@/components/template/editor/dsl/types";
import { buildPipeline } from "@/components/template/editor/template-workbench.pipeline";
import type { PipelineState } from "@/components/template/editor/template-workbench.pipeline";
import {
    createDefaultStatementTemplateDefinition,
    serializeTemplateDefinitionForPersistence,
    syncDefinitionWithDsl,
    type StatementTemplateDefinition,
} from "@/components/template/editor/statement-template-definition";
import type { SearchMode, StatementEditorTabId, StatementTemplateEditorInit, VersionSlot } from "@/components/template/editor/template-workbench.types";

type EditorMode = "edit" | "review";

type EditorDraft = {
    definition: StatementTemplateDefinition;
};

export type PdfOption = "standard" | "high-quality" | "compressed";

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
    activeTab: StatementEditorTabId;
    searchOpen: boolean;
    searchMode: SearchMode;
    searchTerm: string;
    replaceTerm: string;
    activeMatchIndex: number;
    cursorPosition: { line: number; column: number };
    pipeline: PipelineState;
    lastGoodAst: DslAst;
    selectedNode: DslNode | null;

    initialize: (payload: StatementTemplateEditorInit) => void;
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
    setActiveTab: (tab: StatementEditorTabId) => void;
    setSearchOpen: (value: boolean) => void;
    setSearchMode: (mode: SearchMode) => void;
    setSearchTerm: (term: string) => void;
    setReplaceTerm: (term: string) => void;
    setActiveMatchIndex: (index: number) => void;
    setCursorPosition: (position: { line: number; column: number }) => void;
    setDraft: (updater: (draft: EditorDraft) => EditorDraft) => void;
    setSource: (source: string) => void;
    setPreviewSampleData: (sampleData: string) => void;
    setDefinition: (updater: (definition: StatementTemplateDefinition) => StatementTemplateDefinition) => void;
    setPipeline: (pipeline: PipelineState) => void;
    setSelectedNode: (node: DslNode | null) => void;
};

const initialDefinition = createDefaultStatementTemplateDefinition();
const initialSource = initialDefinition.presentation.dsl;
const initialDataSource = initialDefinition.preview.sampleData;
const initialPipeline = buildPipeline(initialSource, initialDataSource);

const initialState = {
    draft: { definition: initialDefinition },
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
    activeTab: "layout" as StatementEditorTabId,
    searchOpen: false,
    searchMode: "search" as SearchMode,
    searchTerm: "",
    replaceTerm: "",
    activeMatchIndex: 0,
    cursorPosition: { line: 1, column: 1 },
    pipeline: initialPipeline,
    lastGoodAst: initialPipeline.ast,
    selectedNode: null,
};

export const useTemplateEditorStore = create<TemplateEditorStoreState>((set) => ({
    ...initialState,

    initialize: ({ definition, status, version }) => {
        const persisted = serializeTemplateDefinitionForPersistence(syncDefinitionWithDsl(definition));
        const pipeline = buildPipeline(persisted.source, persisted.dataSource);
        set({
            ...initialState,
            draft: { definition: persisted.definition },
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
    setActiveTab: (activeTab) => set({ activeTab }),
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
            draft: {
                definition: syncDefinitionWithDsl({
                    ...state.draft.definition,
                    presentation: {
                        ...state.draft.definition.presentation,
                        dsl: source,
                    },
                }),
            },
        })),

    setPreviewSampleData: (sampleData) =>
        set((state) => ({
            draft: {
                definition: {
                    ...state.draft.definition,
                    preview: {
                        ...state.draft.definition.preview,
                        sampleData,
                    },
                },
            },
        })),

    setDefinition: (updater) =>
        set((state) => ({
            draft: {
                definition: syncDefinitionWithDsl(updater(state.draft.definition)),
            },
        })),

    setPipeline: (pipeline) =>
        set((state) => ({
            pipeline,
            lastGoodAst: pipeline.diagnostics.some((diagnostic) => diagnostic.severity === "error")
                ? state.lastGoodAst
                : pipeline.ast,
        })),
    setSelectedNode: (selectedNode) => set({ selectedNode }),
}));
