"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ComponentInspector } from "./editor/ComponentInspector";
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
    MoreHorizontalIcon,
    ParagraphSpacingIcon,
    QrCodeIcon,
    Redo03Icon,
    Search01Icon,
    SearchReplaceIcon,
    TextIcon,
    Undo03Icon,
    ValidationIcon,
    Settings01Icon,
} from "@hugeicons/core-free-icons";
import {
    approveTemplate,
    requestTemplateApproval,
    updateTemplateDraft,
    type TemplateStatusView,
} from "@/app/actions/template_actions";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
    Menubar,
    MenubarContent,
    MenubarItem,
    MenubarLabel,
    MenubarMenu,
    MenubarSeparator,
    MenubarTrigger,
} from "@/components/ui/menubar";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { AuthSession } from "@/lib/auth.types";
import { cn } from "@/lib/utils";
import { useTemplateEditorStore } from "@/stores/templateEditorStore";
import { TemplateEditorPreviewPane } from "./TemplateEditorPreviewPane";
import { TemplateEditorSidebarTabs } from "./TemplateEditorSidebarTabs";
import { TemplateSidebarTabPanel } from "./TemplateSidebarTabPanel";
import { TemplateSettingsPanel } from "./TemplateSettingsPanel";
import { TemplateWorkbenchHeader } from "./TemplateWorkbenchHeader";
import { sidebarTabDescriptions, statusLabelMap } from "./template-workbench.constants";
import { buildPipeline, defaultDataSource, escapeRegExp, getSearchMatches } from "./template-workbench.pipeline";
import type { SidebarTabId, VersionOption } from "./template-workbench.types";
import { CodeMirrorDslEditor } from "./editor/CodeMirrorDslEditor";
import type { TemplateEditorApi } from "./editor/api";
import { createPdfExportClone } from "./editor/pdf-export";
import { blankTemplate } from "./samples";
import { getTagRange, rebuildTag } from "./editor/tag-rewriter";
import type { DslNode } from "./dsl/types";

export type TemplateWorkbenchProps = {
    session: AuthSession;
    templateId: string;
    templateName: string;
    templateLabels: string[];
    initialSource: string;
    initialDataSource: string;
    initialStatus: TemplateStatusView;
    initialVersion: number;
    revisionQuery?: string;
};

const insertItems = [
    { label: "Text", icon: TextIcon, snippet: '<Text style="text-base">New text</Text>' },
    { label: "Field", icon: CodeIcon, snippet: '<Field label="Customer Name" path="customer.fullName" />' },
    { label: "Table", icon: LayoutTable01Icon, snippet: '<Table source="transactions">\n  <Column header="Date" path="transactionDate" />\n</Table>' },
    { label: "Row", icon: InsertRowIcon, snippet: "<Row>\n  <Column></Column>\n</Row>" },
    { label: "Column", icon: InsertColumnIcon, snippet: '<Column width="50%"></Column>' },
    { label: "Image", icon: Image01Icon, snippet: '<Image src="/logo.png" />' },
    { label: "Barcode / QR", icon: QrCodeIcon, snippet: '<QR value="customer.uid" />' },
    { label: "Line", icon: LineIcon, snippet: "<Divider />" },
    { label: "Spacer", icon: ParagraphSpacingIcon, snippet: '<Section gap="4"></Section>' },
    { label: "Page Break", icon: FileAddIcon, snippet: '<Page id="new-page" size="A4" margin="20mm">\n</Page>' },
] as const;

const placeholderTabs: Array<Exclude<SidebarTabId, "template" | "settings">> = ["components", "errors", "history", "assistant"];

export function TemplateWorkbench({
    session,
    templateId,
    templateName,
    templateLabels,
    initialSource,
    initialDataSource,
    initialStatus,
    initialVersion,
    revisionQuery,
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
        sidebarCollapsed,
        activeSidebarTab,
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
        setSidebarCollapsed,
        setActiveSidebarTab,
        setSearchOpen,
        setSearchMode,
        setSearchTerm,
        setReplaceTerm,
        setActiveMatchIndex,
        setCursorPosition,
        setDraft,
        setSource,
        setPipeline,
        settings,
        setSettings,
    } = useTemplateEditorStore();

    const selectedNode = useTemplateEditorStore((state) => state.selectedNode);
    useEffect(() => {
        if (selectedNode) {
            setInspectorOpen(true);
        }
    }, [selectedNode]);

    useEffect(() => {
        initialize({
            source: initialSource,
            dataSource: initialDataSource,
            status: initialStatus,
            version: initialVersion,
        });
    }, [initialize, initialDataSource, initialSource, initialStatus, initialVersion, templateId]);

    const source = draft.source;
    const dataSource = draft.dataSource;
    const diagnostics = useMemo(() => [...pipeline.dataDiagnostics, ...pipeline.diagnostics], [pipeline]);
    const errorCount = diagnostics.filter((diagnostic) => diagnostic.severity === "error").length;
    const warningCount = diagnostics.filter((diagnostic) => diagnostic.severity === "warning").length;
    const searchMatches = useMemo(() => getSearchMatches(source, searchTerm), [source, searchTerm]);
    const activeSearchIndex = searchMatches.length ? Math.min(activeMatchIndex, searchMatches.length - 1) : 0;
    const visibleAst = errorCount ? lastGoodAst : pipeline.ast;

    const versionOptions = useMemo<VersionOption[]>(() => {
        const options: VersionOption[] = [
            { value: "current", label: `v${version} (${statusLabelMap[workflowStatus]})`, status: workflowStatus },
        ];

        if (workflowStatus !== "draft") {
            options.push({ value: "next_draft", label: `v${version + 1} (Draft)`, status: "draft" });
        }

        return options;
    }, [version, workflowStatus]);

    const effectiveSelectedVersionSlot = versionOptions.some((option) => option.value === selectedVersionSlot)
        ? selectedVersionSlot
        : "current";

    const activeVersionOption =
        versionOptions.find((option) => option.value === effectiveSelectedVersionSlot) ?? versionOptions[0];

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
    }, [dataSource, runPipeline, source]);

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
            const response = await updateTemplateDraft({ templateId, source, dataSource, baseVersion: version });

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

        setDraft(() => ({ source: blankTemplate, dataSource: defaultDataSource }));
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
            setStatusMessage("Switch to Edit Mode before inserting DSL elements.");
            return;
        }

        const selection = editorApiRef.current?.getSelectionContext();
        const from = selection?.from ?? source.length;
        const to = selection?.to ?? source.length;
        editorApiRef.current?.applyEdits([{ from, to, insert: snippet }], { origin: "toolbar-insert" });
        setStatusMessage("Inserted DSL element");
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

        setDraft((value) => ({
            ...value,
            source: `${value.source.slice(0, match)}${replaceTerm}${value.source.slice(match + searchTerm.length)}`,
        }));

        setStatusMessage("Replaced current match");
    };

    const replaceAllMatches = () => {
        if (!searchTerm || !isEditing) {
            return;
        }

        setDraft((value) => ({
            ...value,
            source: value.source.replaceAll(new RegExp(escapeRegExp(searchTerm), "gi"), replaceTerm),
        }));
        setActiveMatchIndex(0);
        setStatusMessage("Replaced all matches");
    };

    return (
        <Tabs
            value={activeSidebarTab}
            onValueChange={(value) => setActiveSidebarTab(value as SidebarTabId)}
            className="flex h-screen min-h-0 flex-col overflow-hidden bg-muted/40 text-foreground"
        >
            <TemplateWorkbenchHeader
                templateName={templateName}
                templateLabels={templateLabels}
                revisionQuery={revisionQuery}
                statusMessage={statusMessage}
                version={version}
                effectiveSelectedVersionSlot={effectiveSelectedVersionSlot}
                versionOptions={versionOptions}
                activeVersionStatus={activeVersionOption.status}
                workflowStatus={workflowStatus}
                isMutating={isMutating}
                isEditing={isEditing}
                errorCount={errorCount}
                source={source}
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
                <div className="h-full w-full min-h-0 overflow-hidden bg-background">
                    <TabsContent
                        value="template"
                        className={cn(
                            "mt-0 grid h-full min-h-0 overflow-hidden bg-background",
                            inspectorOpen
                                ? "grid-cols-[minmax(400px,1fr)_minmax(320px,35vw)_320px]"
                                : "grid-cols-[minmax(400px,1fr)_minmax(320px,40vw)]"
                        )}
                    >
                            <section className="flex min-h-0 flex-col overflow-hidden bg-background">
                                <div className="flex h-12 shrink-0 items-center justify-between border-b px-4">
                                    <div className="flex items-center gap-5 text-xs text-muted-foreground">
                                        <span className={cn("flex items-center gap-1.5", errorCount && "text-destructive")}>
                                            <HugeiconsIcon icon={errorCount ? AlertCircleIcon : CheckmarkCircle01Icon} />
                                            {errorCount ? `${errorCount} issues` : warningCount ? `${warningCount} warnings` : "No issues"}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <HugeiconsIcon icon={CheckmarkCircle01Icon} />Auto-save enabled
                                        </span>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" aria-label="Editor options">
                                                    <HugeiconsIcon icon={MoreHorizontalIcon} />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Editor</DropdownMenuLabel>
                                                <DropdownMenuItem onSelect={saveDraft}>Save Draft</DropdownMenuItem>
                                                <DropdownMenuItem onSelect={resetDraft}>Reset Sample</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>

                                    {/* Properties Toggle Button on the Right */}
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className={cn(
                                                "h-8 gap-1.5 px-2.5 text-xs rounded-md",
                                                inspectorOpen && "bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary"
                                            )}
                                            onClick={() => setInspectorOpen(!inspectorOpen)}
                                        >
                                            <HugeiconsIcon icon={Settings01Icon} className="size-4" />
                                            Properties
                                        </Button>
                                    </div>
                                </div>

                                <div className="sticky top-0 z-10 flex min-h-11 shrink-0 items-center gap-3 border-b bg-background px-3 py-2">
                                    <Menubar className="border-0 bg-transparent p-0 shadow-none">
                                        <MenubarMenu>
                                            <MenubarTrigger>
                                                <HugeiconsIcon icon={FileAddIcon} data-icon="inline-start" />Insert
                                            </MenubarTrigger>
                                            <MenubarContent className="w-64">
                                                <MenubarLabel>Elements</MenubarLabel>
                                                {insertItems.map((item) => (
                                                    <MenubarItem key={item.label} onSelect={() => insertSnippet(item.snippet)} disabled={!isEditing}>
                                                        <HugeiconsIcon icon={item.label === "Barcode / QR" ? BarCode01Icon : item.icon} />
                                                        {item.label}
                                                    </MenubarItem>
                                                ))}
                                            </MenubarContent>
                                        </MenubarMenu>

                                        <MenubarMenu>
                                            <MenubarTrigger>
                                                <HugeiconsIcon icon={Search01Icon} data-icon="inline-start" />Search
                                            </MenubarTrigger>
                                            <MenubarContent className="w-48">
                                                <MenubarItem onSelect={() => toggleSearchPanel("search")}>
                                                    <HugeiconsIcon icon={Search01Icon} />Find
                                                </MenubarItem>
                                                <MenubarItem onSelect={() => toggleSearchPanel("replace")}>
                                                    <HugeiconsIcon icon={SearchReplaceIcon} />Replace
                                                </MenubarItem>
                                            </MenubarContent>
                                        </MenubarMenu>

                                        <MenubarMenu>
                                            <MenubarTrigger>
                                                <HugeiconsIcon icon={CodeIcon} data-icon="inline-start" />Editor
                                            </MenubarTrigger>
                                            <MenubarContent className="w-52">
                                                <MenubarItem onSelect={() => editorApiRef.current?.formatDocument()} disabled={!isEditing}>
                                                    <HugeiconsIcon icon={CodeIcon} />Format
                                                </MenubarItem>
                                                <MenubarItem onSelect={refreshPreview}>
                                                    <HugeiconsIcon icon={ValidationIcon} />Validate
                                                </MenubarItem>
                                                <MenubarSeparator />
                                                <MenubarItem onSelect={() => editorApiRef.current?.undo()} disabled={!isEditing}>
                                                    <HugeiconsIcon icon={Undo03Icon} />Undo
                                                </MenubarItem>
                                                <MenubarItem onSelect={() => editorApiRef.current?.redo()} disabled={!isEditing}>
                                                    <HugeiconsIcon icon={Redo03Icon} />Redo
                                                </MenubarItem>
                                                <MenubarSeparator />
                                                <MenubarItem onSelect={() => setWrapEnabled(!wrapEnabled)}>
                                                    {wrapEnabled ? "Disable Wrap" : "Enable Wrap"}
                                                </MenubarItem>
                                            </MenubarContent>
                                        </MenubarMenu>
                                    </Menubar>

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
                                    <span className="flex items-center gap-1.5 text-emerald-600">
                                        <HugeiconsIcon icon={CheckmarkCircle01Icon} />Validation: On
                                    </span>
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

                            {inspectorOpen && (
                                <ComponentInspector
                                    onUpdateAttributes={handleUpdateAttributes}
                                    onClose={() => setInspectorOpen(false)}
                                />
                            )}
                        </TabsContent>

                        <TabsContent value="settings" className="mt-0 h-full min-h-0 bg-background">
                            <TemplateSettingsPanel
                                settings={settings}
                                isEditing={isEditing}
                                onSettingsChange={setSettings}
                            />
                        </TabsContent>

                        <TabsContent value="assistant" className="mt-0 h-full min-h-0 bg-background">
                            <TemplateSidebarTabPanel title="AI Assistant" description={sidebarTabDescriptions["assistant"]} />
                        </TabsContent>
                    </div>
                </main>
            </Tabs>
    );
}
