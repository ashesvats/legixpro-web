"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    AlertCircleIcon,
    BarCode01Icon,
    CheckmarkCircle01Icon,
    CodeIcon,
    FileAddIcon,
    Image01Icon,
    InsertColumnIcon,
    InsertRowIcon,
    LayoutTable01Icon,
    LineIcon,
    ParagraphSpacingIcon,
    QrCodeIcon,
    Search01Icon,
    Settings01Icon,
    TextIcon,
    ValidationIcon,
} from "@hugeicons/core-free-icons";
import {
    approveTemplate,
    requestTemplateApproval,
    updateTemplateDraft,
    type TemplateStatusView,
} from "@/app/actions/template_actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Menubar,
    MenubarContent,
    MenubarItem,
    MenubarLabel,
    MenubarMenu,
    MenubarSeparator,
    MenubarShortcut,
    MenubarSub,
    MenubarSubContent,
    MenubarSubTrigger,
    MenubarTrigger,
} from "@/components/ui/menubar";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { AuthSession } from "@/lib/auth.types";
import { cn } from "@/lib/utils";
import { useTemplateEditorStore } from "@/stores/templateEditorStore";
import { AudiencePanel, DataContractPanel, RuntimePanel, ValidationPanel, WorkflowCompatibilityPanel } from "./StructuredTemplatePanels";
import { TemplateEditorPreviewPane } from "./TemplateEditorPreviewPane";
import { TemplateWorkbenchHeader } from "./TemplateWorkbenchHeader";
import { buildTemplateVariableSections } from "./template-workbench.variables";
import { buildPipeline, defaultDataSource, escapeRegExp, getSearchMatches } from "./template-workbench.pipeline";
import type { StatementEditorTabId, StatementTemplateEditorCatalogs, VersionOption } from "./template-workbench.types";
import { CodeMirrorDslEditor } from "./editor/CodeMirrorDslEditor";
import type { TemplateEditorApi } from "./editor/api";
import { createPdfExportClone } from "./editor/pdf-export";
import { blankTemplate } from "./samples";
import { getTagRange, rebuildTag } from "./editor/tag-rewriter";
import type { DslNode } from "./dsl/types";
import {
    createDefaultStatementTemplateDefinition,
    serializeTemplateDefinitionForPersistence,
    validateStatementTemplateDefinition,
    type StatementTemplateDefinition,
} from "./statement-template-definition";
import { ComponentInspector } from "./editor/ComponentInspector";

export type TemplateWorkbenchProps = {
    session: AuthSession;
    templateId: string;
    templateName: string;
    templateLabels: string[];
    initialDefinition: StatementTemplateDefinition;
    initialStatus: TemplateStatusView;
    initialVersion: number;
    revisionQuery?: string;
    catalogs: StatementTemplateEditorCatalogs;
};

const statementComponentItems = [
    { label: "Text", icon: TextIcon, snippet: '<Text style="text-base">New text</Text>' },
    { label: "Field", icon: CodeIcon, snippet: '<Field label="Customer Name" path="customer.fullName" />' },
    {
        label: "Transaction Table",
        icon: LayoutTable01Icon,
        snippet: '<Table source="transactions">\n  <Column header="Date" path="transactionDate" format="date" width="90" />\n  <Column header="Description" path="description" />\n  <Column header="Reference No." path="referenceNumber" />\n</Table>',
    },
    { label: "Row", icon: InsertRowIcon, snippet: "<Row>\n  <Column></Column>\n</Row>" },
    { label: "Column", icon: InsertColumnIcon, snippet: '<Column width="50%"></Column>' },
    { label: "Image", icon: Image01Icon, snippet: '<Image src="/logo.png" />' },
    { label: "QR / Barcode", icon: QrCodeIcon, snippet: '<QR value="customer.uid" />' },
    { label: "Divider", icon: LineIcon, snippet: "<Divider />" },
    { label: "Section", icon: ParagraphSpacingIcon, snippet: '<Section title="New Section">\n  <Text style="text-sm">Section content</Text>\n</Section>' },
    { label: "Page Break", icon: FileAddIcon, snippet: '<Page id="statement-page-2" size="A4" margin="20mm">\n</Page>' },
] as const;

const workflowVariables = [
    { label: "Statement Period From", insertText: "{{statement.period.from}}" },
    { label: "Statement Period To", insertText: "{{statement.period.to}}" },
    { label: "Statement Generated At", insertText: "{{statement.generatedAt}}" },
    { label: "Workflow Run ID", insertText: "{{workflow.runId}}" },
    { label: "Statement PDF URL", insertText: "{{artifact.statementPdfUrl}}" },
] as const;

const editorTabs: Array<{ id: StatementEditorTabId; label: string; icon: typeof TextIcon }> = [
    { id: "layout", label: "Design", icon: TextIcon },
    { id: "dataContract", label: "Required Data", icon: CodeIcon },
    { id: "audience", label: "Who Gets It", icon: Search01Icon },
    { id: "runtime", label: "Output Settings", icon: Settings01Icon },
    { id: "workflow", label: "Delivery Setup", icon: QrCodeIcon },
    { id: "validation", label: "Preview & Checks", icon: ValidationIcon },
];

export function TemplateWorkbench({
    session,
    templateId,
    templateName,
    templateLabels,
    initialDefinition,
    initialStatus,
    initialVersion,
    revisionQuery,
    catalogs,
}: TemplateWorkbenchProps) {
    void session;

    const router = useRouter();
    const editorApiRef = useRef<TemplateEditorApi | null>(null);
    const previewRef = useRef<HTMLDivElement | null>(null);
    const cycleRef = useRef(0);
    const [inspectorOpen, setInspectorOpen] = useState(true);

    const {
        draft,
        mode,
        workflowStatus,
        version,
        selectedVersionSlot,
        isEditing,
        statusMessage,
        isMutating,
        zoom,
        wrapEnabled,
        activeTab,
        searchOpen,
        searchMode,
        searchTerm,
        replaceTerm,
        activeMatchIndex,
        cursorPosition,
        pipeline,
        lastGoodAst,
        initialize,
        setMode,
        setWorkflowStatus,
        setVersion,
        setSelectedVersionSlot,
        setIsEditing,
        setStatusMessage,
        setIsMutating,
        setZoom,
        setWrapEnabled,
        setActiveTab,
        setSearchOpen,
        setSearchMode,
        setSearchTerm,
        setReplaceTerm,
        setActiveMatchIndex,
        setCursorPosition,
        setDraft,
        setSource,
        setPreviewSampleData,
        setDefinition,
        setPipeline,
    } = useTemplateEditorStore();

    const selectedNode = useTemplateEditorStore((state) => state.selectedNode);
    const isInspectorVisible = inspectorOpen || Boolean(selectedNode);

    useEffect(() => {
        initialize({
            definition: initialDefinition,
            status: initialStatus,
            version: initialVersion,
        });
    }, [initialDefinition, initialStatus, initialVersion, initialize, templateId]);

    const definition = draft.definition;
    const persisted = useMemo(() => serializeTemplateDefinitionForPersistence(definition), [definition]);
    const source = persisted.source;
    const dataSource = persisted.dataSource;
    const definitionValidation = useMemo(() => validateStatementTemplateDefinition(definition), [definition]);
    const diagnostics = useMemo(() => [...pipeline.dataDiagnostics, ...pipeline.diagnostics], [pipeline]);
    const errorCount = useMemo(
        () =>
            [...diagnostics, ...definitionValidation.issues.filter((issue) => issue.severity === "error")].length,
        [definitionValidation.issues, diagnostics],
    );
    const warningCount = definitionValidation.issues.filter((issue) => issue.severity === "warning").length;
    const searchMatches = useMemo(() => getSearchMatches(source, searchTerm), [source, searchTerm]);
    const activeSearchIndex = searchMatches.length ? Math.min(activeMatchIndex, searchMatches.length - 1) : 0;
    const visibleAst = diagnostics.some((diagnostic) => diagnostic.severity === "error") ? lastGoodAst : pipeline.ast;
    const variableSections = useMemo(() => buildTemplateVariableSections(), []);

    const versionOptions = useMemo<VersionOption[]>(() => {
        const options: VersionOption[] = [
            {
                value: "current",
                label: workflowStatus === "draft" ? "Current draft" : workflowStatus === "published" ? "Published version" : "Current version",
                status: workflowStatus,
            },
        ];

        if (workflowStatus !== "draft") {
            options.push({ value: "next_draft", label: "Next draft", status: "draft" });
        }

        return options;
    }, [workflowStatus]);

    const effectiveSelectedVersionSlot = versionOptions.some((option) => option.value === selectedVersionSlot)
        ? selectedVersionSlot
        : "current";

    const activeVersionOption = versionOptions.find((option) => option.value === effectiveSelectedVersionSlot) ?? versionOptions[0];

    const toggleSearchPanel = (nextMode: "search" | "replace") => {
        const shouldClose = searchOpen && searchMode === nextMode;
        setSearchMode(nextMode);
        setSearchOpen(!shouldClose);
    };

    const runPipeline = useCallback((nextSource: string, nextDataSource: string) => {
        const cycle = (cycleRef.current += 1);

        window.setTimeout(() => {
            if (cycle !== cycleRef.current) {
                return;
            }

            const next = buildPipeline(nextSource, nextDataSource);
            setPipeline(next);
        }, 160);
    }, [setPipeline]);

    useEffect(() => {
        runPipeline(source, dataSource);
    }, [dataSource, runPipeline, setPipeline, source]);

    const saveDraft = async () => {
        if (isMutating) {
            return;
        }

        if (!isEditing) {
            setStatusMessage("Switch to Edit Mode before saving.");
            return;
        }

        if (errorCount > 0) {
            setStatusMessage("Fix validation errors before saving.");
            return;
        }

        setIsMutating(true);
        setStatusMessage("Saving...");

        try {
            const response = await updateTemplateDraft({ templateId, definition, baseVersion: version });

            if (!response.success) {
                setStatusMessage(response.error);
                return;
            }

            setVersion(response.data.version);
            setWorkflowStatus(response.data.status);
            setSelectedVersionSlot("current");
            setStatusMessage("Last saved just now");
            router.refresh();
        } finally {
            setIsMutating(false);
        }
    };

    const resetDraft = () => {
        if (!isEditing) {
            setStatusMessage("Switch to Edit Mode before resetting draft content.");
            return;
        }

        setDraft(() => ({
            definition: createDefaultStatementTemplateDefinition({
                dsl: blankTemplate,
                sampleDataSource: defaultDataSource,
            }),
        }));
        setStatusMessage("Reset locally");
    };

    const refreshPreview = () => {
        const next = buildPipeline(source, dataSource);
        setPipeline(next);
        setStatusMessage("Preview refreshed");
    };

    const submitForApproval = async () => {
        if (isMutating || workflowStatus !== "draft") {
            return;
        }

        setIsMutating(true);
        setStatusMessage("Submitting for approval...");

        try {
            const response = await requestTemplateApproval({ templateId });
            if (!response.success) {
                setStatusMessage(response.error);
                return;
            }

            setWorkflowStatus(response.data.status);
            setSelectedVersionSlot("current");
            setIsEditing(false);
            setMode("review");
            setStatusMessage("Submitted for approval");
            router.refresh();
        } finally {
            setIsMutating(false);
        }
    };

    const approveAndPublish = async () => {
        if (isMutating || workflowStatus !== "pending_approval") {
            return;
        }

        setIsMutating(true);
        setStatusMessage("Publishing template...");

        try {
            const response = await approveTemplate({ templateId });
            if (!response.success) {
                setStatusMessage(response.error);
                return;
            }

            setWorkflowStatus(response.data.status);
            setSelectedVersionSlot("current");
            setIsEditing(false);
            setMode("review");
            setStatusMessage("Template published");
            router.refresh();
        } finally {
            setIsMutating(false);
        }
    };

    const downloadPdf = async () => {
        if (!previewRef.current) {
            return;
        }

        setStatusMessage("Preparing PDF");
        const { default: html2pdf } = await import("html2pdf.js");
        const exportClone = createPdfExportClone(previewRef.current);

        try {
            await html2pdf()
                .set({
                    filename: "bank-statement-template.pdf",
                    margin: 0,
                    image: { type: "jpeg", quality: 0.98 },
                    html2canvas: {
                        backgroundColor: "#ffffff",
                        onclone: (clonedDocument: Document) => {
                            clonedDocument.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => node.remove());
                            clonedDocument.documentElement.style.backgroundColor = "rgb(255, 255, 255)";
                            clonedDocument.documentElement.style.color = "rgb(15, 23, 42)";
                            clonedDocument.body.style.backgroundColor = "rgb(255, 255, 255)";
                            clonedDocument.body.style.color = "rgb(15, 23, 42)";
                        },
                        scale: 2,
                        useCORS: true,
                    },
                    jsPDF: { unit: "px", format: [794, 1123], orientation: "portrait" },
                    pagebreak: { mode: ["css", "legacy"], before: "[data-template-page] + [data-template-page]" },
                })
                .from(exportClone.element)
                .save();

            setStatusMessage("PDF downloaded");
        } catch (error) {
            console.error("PDF export failed", error);
            setStatusMessage("PDF export failed");
        } finally {
            exportClone.cleanup();
        }
    };

    const insertSnippet = (snippet: string) => {
        if (!isEditing) {
            setStatusMessage("Switch to Edit Mode before inserting layout elements.");
            return;
        }

        const selection = editorApiRef.current?.getSelectionContext();
        const from = selection?.from ?? source.length;
        const to = selection?.to ?? source.length;
        editorApiRef.current?.applyEdits([{ from, to, insert: snippet }], { origin: "toolbar-insert" });
        setStatusMessage("Inserted layout element");
    };

    const handleUpdateAttributes = useCallback((node: DslNode, newAttrs: Record<string, string | true>) => {
        const api = editorApiRef.current;
        if (!api) return;

        const currentSource = api.getSource();
        const range = getTagRange(currentSource, node.loc.offset);
        if (range) {
            const newTag = rebuildTag(node.type, newAttrs, range.isSelfClosing);
            api.applyEdits([{ from: range.from, to: range.to, insert: newTag }], { origin: "inspector-edit" });
            setStatusMessage(`Updated <${node.type}> attributes`);
        }
    }, [setStatusMessage]);

    const replaceCurrentMatch = () => {
        const match = searchMatches[activeSearchIndex];
        if (match === undefined || !isEditing) {
            return;
        }

        setSource(`${source.slice(0, match)}${replaceTerm}${source.slice(match + searchTerm.length)}`);
        setStatusMessage("Replaced current match");
    };

    const replaceAllMatches = () => {
        if (!searchTerm || !isEditing) {
            return;
        }

        setSource(source.replaceAll(new RegExp(escapeRegExp(searchTerm), "gi"), replaceTerm));
        setActiveMatchIndex(0);
        setStatusMessage("Replaced all matches");
    };

    return (
        <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as StatementEditorTabId)}
            className="flex h-screen min-h-0 flex-col overflow-hidden bg-muted/40 text-foreground"
        >
            <TemplateWorkbenchHeader
                templateName={templateName}
                templateLabels={templateLabels}
                revisionQuery={revisionQuery}
                version={version}
                statusMessage={statusMessage}
                effectiveSelectedVersionSlot={effectiveSelectedVersionSlot}
                versionOptions={versionOptions}
                activeVersionStatus={activeVersionOption.status}
                workflowStatus={workflowStatus}
                isMutating={isMutating}
                isEditing={isEditing}
                errorCount={errorCount}
                source={source}
                activeTab={activeTab}
                tabs={editorTabs}
                onTabChange={setActiveTab}
                onVersionSlotChange={(slot) => {
                    setSelectedVersionSlot(slot);
                    setStatusMessage(slot === "next_draft" ? `Draft v${version + 1} selected` : "Viewing current saved version");
                    setIsEditing(mode === "edit");
                }}
                onRefreshPreview={refreshPreview}
                onSaveDraft={saveDraft}
                onResetDraft={resetDraft}
                onSubmitForApproval={submitForApproval}
                onApproveAndPublish={approveAndPublish}
                onDownloadPdf={downloadPdf}
                onArchive={() => setStatusMessage("Archive action is not wired yet")}
            />

            <main className="min-h-0 flex-1 overflow-hidden">
                <TabsContent value="layout" className="mt-0 grid h-full min-h-0 overflow-hidden bg-background data-[state=inactive]:hidden">
                    <div className={cn(
                        "grid h-full min-h-0 overflow-hidden bg-background",
                        isInspectorVisible
                            ? "grid-cols-[minmax(420px,1fr)_minmax(360px,38vw)_320px]"
                            : "grid-cols-[minmax(420px,1fr)_minmax(360px,42vw)]"
                    )}>
                        <section className="flex min-h-0 flex-col overflow-hidden bg-background">
                            <div className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between gap-3 border-b bg-background px-4">
                                <div className="flex min-w-0 items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <HugeiconsIcon icon={CodeIcon} className="size-4 text-primary" />
                                        <span className="text-sm font-semibold tracking-tight text-foreground">Editor</span>
                                    </div>

                                    <Menubar className="h-8 rounded-full border-border/70 bg-background px-1">
                                        <MenubarMenu>
                                            <MenubarTrigger className="gap-1.5 px-3 text-sm">
                                                <HugeiconsIcon icon={FileAddIcon} className="size-4" />
                                                Insert
                                            </MenubarTrigger>
                                            <MenubarContent className="w-64">
                                                <MenubarLabel>Statement Components</MenubarLabel>
                                                {statementComponentItems.map((item) => (
                                                    <MenubarItem key={item.label} onClick={() => insertSnippet(item.snippet)} disabled={!isEditing}>
                                                        <HugeiconsIcon icon={item.label === "QR / Barcode" ? BarCode01Icon : item.icon} />
                                                        {item.label}
                                                    </MenubarItem>
                                                ))}
                                            </MenubarContent>
                                        </MenubarMenu>

                                        <MenubarMenu>
                                            <MenubarTrigger className="gap-1.5 px-3 text-sm">
                                                <HugeiconsIcon icon={CodeIcon} className="size-4" />
                                                Variables
                                            </MenubarTrigger>
                                            <MenubarContent className="w-64">
                                                <MenubarSub>
                                                    <MenubarSubTrigger>Customer Variables</MenubarSubTrigger>
                                                    <MenubarSubContent className="w-60">
                                                        {variableSections[0]?.items.map((item) => (
                                                            <MenubarItem key={item.id} onClick={() => insertSnippet(item.insertText)} disabled={!isEditing}>
                                                                {item.label}
                                                            </MenubarItem>
                                                        ))}
                                                    </MenubarSubContent>
                                                </MenubarSub>
                                                <MenubarSub>
                                                    <MenubarSubTrigger>Transaction Variables</MenubarSubTrigger>
                                                    <MenubarSubContent className="w-60">
                                                        {variableSections[1]?.items.map((item) => (
                                                            <MenubarItem key={item.id} onClick={() => insertSnippet(item.insertText)} disabled={!isEditing}>
                                                                {item.label}
                                                            </MenubarItem>
                                                        ))}
                                                    </MenubarSubContent>
                                                </MenubarSub>
                                                <MenubarSeparator />
                                                <MenubarLabel>Workflow Variables</MenubarLabel>
                                                {workflowVariables.map((item) => (
                                                    <MenubarItem key={item.label} onClick={() => insertSnippet(item.insertText)} disabled={!isEditing}>
                                                        {item.label}
                                                    </MenubarItem>
                                                ))}
                                            </MenubarContent>
                                        </MenubarMenu>

                                        <MenubarMenu>
                                            <MenubarTrigger className="gap-1.5 px-3 text-sm">
                                                <HugeiconsIcon icon={Search01Icon} className="size-4" />
                                                Search
                                            </MenubarTrigger>
                                            <MenubarContent className="w-52">
                                                <MenubarLabel>Find & Replace</MenubarLabel>
                                                <MenubarItem onClick={() => toggleSearchPanel("search")}>
                                                    Find
                                                    <MenubarShortcut>⌘F</MenubarShortcut>
                                                </MenubarItem>
                                                <MenubarItem onClick={() => toggleSearchPanel("replace")}>
                                                    Replace
                                                    <MenubarShortcut>⌥⌘F</MenubarShortcut>
                                                </MenubarItem>
                                            </MenubarContent>
                                        </MenubarMenu>

                                        <MenubarMenu>
                                            <MenubarTrigger className="gap-1.5 px-3 text-sm">
                                                <HugeiconsIcon icon={CodeIcon} className="size-4" />
                                                Editor
                                            </MenubarTrigger>
                                            <MenubarContent className="w-56">
                                                <MenubarLabel>Editing Tools</MenubarLabel>
                                                <MenubarItem onClick={() => editorApiRef.current?.formatDocument()} disabled={!isEditing}>
                                                    Format Document
                                                </MenubarItem>
                                                <MenubarItem onClick={refreshPreview}>
                                                    Validate Layout
                                                </MenubarItem>
                                                <MenubarSeparator />
                                                <MenubarItem onClick={() => editorApiRef.current?.undo()} disabled={!isEditing}>
                                                    Undo
                                                    <MenubarShortcut>⌘Z</MenubarShortcut>
                                                </MenubarItem>
                                                <MenubarItem onClick={() => editorApiRef.current?.redo()} disabled={!isEditing}>
                                                    Redo
                                                    <MenubarShortcut>⇧⌘Z</MenubarShortcut>
                                                </MenubarItem>
                                                <MenubarSeparator />
                                                <MenubarItem onClick={() => setWrapEnabled(!wrapEnabled)}>
                                                    {wrapEnabled ? "Disable Wrap" : "Enable Wrap"}
                                                </MenubarItem>
                                            </MenubarContent>
                                        </MenubarMenu>
                                    </Menubar>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className={cn("h-9 gap-1.5 rounded-full px-3 text-xs", isInspectorVisible && "bg-primary/10 text-primary")}
                                        onClick={() => setInspectorOpen(!isInspectorVisible)}
                                    >
                                        <HugeiconsIcon icon={ValidationIcon} className="size-4" />
                                        Properties
                                    </Button>
                                </div>
                            </div>

                            <div className={cn("grid shrink-0 overflow-hidden border-b bg-muted/30 transition-[grid-template-rows] duration-200", searchOpen ? "grid-rows-[auto]" : "grid-rows-[0fr]")}>
                                <div className="min-h-0 overflow-hidden">
                                    <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                                        <ToggleGroup
                                            type="single"
                                            value={searchMode}
                                            onValueChange={(value) => value && setSearchMode(value as "search" | "replace")}
                                            variant="outline"
                                            size="sm"
                                        >
                                            <ToggleGroupItem value="search">Search</ToggleGroupItem>
                                            <ToggleGroupItem value="replace">Replace</ToggleGroupItem>
                                        </ToggleGroup>
                                        <Input
                                            className="h-9 w-64"
                                            placeholder="Find in statement.dsl"
                                            value={searchTerm}
                                            onChange={(event) => setSearchTerm(event.target.value)}
                                            autoFocus
                                        />
                                        {searchMode === "replace" ? (
                                            <Input
                                                className="h-9 w-64"
                                                placeholder="Replace with"
                                                value={replaceTerm}
                                                onChange={(event) => setReplaceTerm(event.target.value)}
                                            />
                                        ) : null}
                                        <span className="min-w-20 text-xs text-muted-foreground">
                                            {searchTerm ? `${searchMatches.length ? activeSearchIndex + 1 : 0}/${searchMatches.length}` : "0/0"}
                                        </span>
                                        <Button variant="outline" size="sm" onClick={() => setActiveMatchIndex(Math.max(0, activeSearchIndex - 1))}>
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setActiveMatchIndex(searchMatches.length ? (activeSearchIndex + 1) % searchMatches.length : 0)}
                                        >
                                            Next
                                        </Button>
                                        {searchMode === "replace" ? (
                                            <>
                                                <Button variant="outline" size="sm" onClick={replaceCurrentMatch} disabled={!isEditing || !searchMatches.length}>
                                                    Replace
                                                </Button>
                                                <Button variant="outline" size="sm" onClick={replaceAllMatches} disabled={!isEditing || !searchMatches.length}>
                                                    Replace All
                                                </Button>
                                            </>
                                        ) : null}
                                    </div>
                                </div>
                            </div>

                            <div className="min-h-0 flex-1 overflow-hidden">
                                <CodeMirrorDslEditor
                                    ref={editorApiRef}
                                    source={source}
                                    ast={pipeline.ast}
                                    diagnostics={diagnostics}
                                    lineNumbersEnabled
                                    lineWrappingEnabled={wrapEnabled}
                                    readOnly={!isEditing}
                                    onChange={setSource}
                                    onRunValidation={refreshPreview}
                                    onOpenSearch={() => {
                                        setSearchMode("search");
                                        setSearchOpen(true);
                                    }}
                                    onCursorChange={setCursorPosition}
                                />
                            </div>

                            <div className="flex h-8 shrink-0 items-center justify-between border-t bg-background px-4 text-xs text-muted-foreground">
                                <div className="flex items-center gap-4">
                                    <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
                                    <span>Spaces: 2</span>
                                    <span>UTF-8</span>
                                    <span>LF</span>
                                    <span>DSL</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className={cn("inline-flex items-center gap-1.5", errorCount ? "text-destructive" : "text-muted-foreground")}>
                                        <HugeiconsIcon icon={errorCount ? AlertCircleIcon : CheckmarkCircle01Icon} />
                                        {errorCount ? `${errorCount} issue${errorCount === 1 ? "" : "s"}` : warningCount ? `${warningCount} warning${warningCount === 1 ? "" : "s"}` : "No issues"}
                                    </span>
                                    <span className="flex items-center gap-1.5 text-emerald-600">
                                        <HugeiconsIcon icon={CheckmarkCircle01Icon} />
                                        Validation: On
                                    </span>
                                </div>
                            </div>
                        </section>

                        <TemplateEditorPreviewPane
                            source={source}
                            zoom={zoom}
                            ast={visibleAst}
                            data={pipeline.data}
                            previewRef={previewRef}
                            onZoomChange={setZoom}
                        />

                        {isInspectorVisible ? (
                            <ComponentInspector onUpdateAttributes={handleUpdateAttributes} onClose={() => setInspectorOpen(false)} />
                        ) : null}
                    </div>
                </TabsContent>

                <TabsContent value="dataContract" className="mt-0 h-full min-h-0 data-[state=inactive]:hidden">
                    <DataContractPanel definition={definition} isEditing={isEditing} onDefinitionChange={setDefinition} />
                </TabsContent>

                <TabsContent value="audience" className="mt-0 h-full min-h-0 data-[state=inactive]:hidden">
                    <AudiencePanel definition={definition} catalogs={catalogs} isEditing={isEditing} onDefinitionChange={setDefinition} />
                </TabsContent>

                <TabsContent value="runtime" className="mt-0 h-full min-h-0 data-[state=inactive]:hidden">
                    <RuntimePanel definition={definition} isEditing={isEditing} onDefinitionChange={setDefinition} />
                </TabsContent>

                <TabsContent value="workflow" className="mt-0 h-full min-h-0 data-[state=inactive]:hidden">
                    <WorkflowCompatibilityPanel definition={definition} catalogs={catalogs} isEditing={isEditing} onDefinitionChange={setDefinition} />
                </TabsContent>

                <TabsContent value="validation" className="mt-0 h-full min-h-0 data-[state=inactive]:hidden">
                    <ValidationPanel
                        definition={definition}
                        isEditing={isEditing}
                        onDefinitionChange={setDefinition}
                        onPreviewSampleDataChange={setPreviewSampleData}
                        layoutDiagnostics={definitionValidation.layoutDiagnostics}
                        dataDiagnostics={definitionValidation.dataDiagnostics}
                        validationIssues={definitionValidation.issues}
                    />
                </TabsContent>
            </main>
        </Tabs>
    );
}
