"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArchiveRestoreIcon,
  ArrowReloadHorizontalIcon,
  CheckmarkCircle01Icon,
  Download01Icon,
  FloppyDiskIcon,
  PencilEdit02Icon,
} from "@hugeicons/core-free-icons";
import {
  approveTemplate,
  requestTemplateApproval,
  updateTemplateDraft,
  type TemplateStatusView,
} from "@/app/actions/template_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import { parseDsl } from "./dsl/parser";
import { createDiagnostic } from "./dsl/source";
import type { Diagnostic, DslAst, StatementData } from "./dsl/types";
import { validateAst } from "./dsl/validator";
import { CodeMirrorDslEditor } from "./editor/CodeMirrorDslEditor";
import type { TemplateEditorApi } from "./editor/api";
import { createPdfExportClone } from "./editor/pdf-export";
import { AstRenderer } from "./renderer/AstRenderer";
import { sampleData, sampleTemplate } from "./samples";

type PipelineState = {
  ast: DslAst;
  diagnostics: Diagnostic[];
  data: StatementData;
  dataDiagnostics: Diagnostic[];
};

const defaultDataSource = JSON.stringify(sampleData, null, 2);

type TemplateEditorProps = {
  templateId: string;
  templateName: string;
  templateLabels: string[];
  initialSource: string;
  initialDataSource: string;
  initialStatus: TemplateStatusView;
  initialVersion: number;
  revisionQuery?: string;
};

type VersionSlot = "current" | "next_draft";

const statusLabelMap: Record<TemplateStatusView, string> = {
  draft: "Draft",
  pending_approval: "Pending Approval",
  published: "Published",
  archived: "Archived",
};

const parseJsonData = (source: string): { data: StatementData; diagnostics: Diagnostic[] } => {
  try {
    return { data: JSON.parse(source) as StatementData, diagnostics: [] };
  } catch (error) {
    return {
      data: sampleData,
      diagnostics: [
        createDiagnostic(source, 0, {
          code: "DATA_INVALID_JSON",
          source: "data",
          message: error instanceof Error ? `Sample data JSON: ${error.message}` : "Sample data JSON is invalid",
        }),
      ],
    };
  }
};

const buildPipeline = (source: string, dataSource: string): PipelineState => {
  const parsedData = parseJsonData(dataSource);
  const parsed = parseDsl(source);
  const validation = validateAst(parsed.ast, parsedData.data);

  return {
    ast: parsed.ast,
    diagnostics: [...parsed.diagnostics, ...validation],
    data: parsedData.data,
    dataDiagnostics: parsedData.diagnostics,
  };
};

export default function TemplateEditor({
  templateId,
  templateName,
  templateLabels,
  initialSource,
  initialDataSource,
  initialStatus,
  initialVersion,
  revisionQuery,
}: TemplateEditorProps) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => ({
    source: initialSource,
    dataSource: initialDataSource,
  }));
  const [activeTab, setActiveTab] = useState("code");
  const [workflowStatus, setWorkflowStatus] = useState<TemplateStatusView>(initialStatus);
  const [version, setVersion] = useState(initialVersion);
  const [selectedVersionSlot, setSelectedVersionSlot] = useState<VersionSlot>("current");
  const [isEditing, setIsEditing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Loaded");
  const [isMutating, setIsMutating] = useState(false);
  const [zoom, setZoom] = useState(0.85);
  const [lineNumbersEnabled, setLineNumbersEnabled] = useState(true);
  const [pipeline, setPipeline] = useState<PipelineState>(() => buildPipeline(draft.source, draft.dataSource));
  const [lastGoodAst, setLastGoodAst] = useState<DslAst>(pipeline.ast);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const editorApiRef = useRef<TemplateEditorApi | null>(null);
  const cycleRef = useRef(0);
  const source = draft.source;
  const dataSource = draft.dataSource;

  const diagnostics = useMemo(() => [...pipeline.dataDiagnostics, ...pipeline.diagnostics], [pipeline]);
  const errorCount = diagnostics.filter((diagnostic) => diagnostic.severity === "error").length;
  const versionOptions = useMemo(() => {
    const options = [
      {
        value: "current" as const,
        label: `v${version} · ${statusLabelMap[workflowStatus]}`,
        status: workflowStatus,
        version,
      },
    ];

    if (workflowStatus !== "draft") {
      options.push({
        value: "next_draft" as const,
        label: `v${version + 1} · Draft`,
        status: "draft" as const,
        version: version + 1,
      });
    }

    return options;
  }, [version, workflowStatus]);
  const effectiveSelectedVersionSlot = versionOptions.some((option) => option.value === selectedVersionSlot)
    ? selectedVersionSlot
    : "current";
  const activeVersionOption =
    versionOptions.find((option) => option.value === effectiveSelectedVersionSlot) ?? versionOptions[0];
  const canEditSelectedVersion = effectiveSelectedVersionSlot === "next_draft" || workflowStatus === "draft";

  const runPipeline = useCallback((nextSource: string, nextDataSource: string) => {
    const cycle = (cycleRef.current += 1);

    window.setTimeout(() => {
      if (cycle !== cycleRef.current) {
        return;
      }

      const next = buildPipeline(nextSource, nextDataSource);
      setPipeline(next);

      if (!next.diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
        setLastGoodAst(next.ast);
      }
    }, 160);
  }, []);

  useEffect(() => {
    runPipeline(source, dataSource);
  }, [source, dataSource, runPipeline]);

  const saveDraft = async () => {
    if (isMutating) {
      return;
    }

    if (!isEditing) {
      setStatusMessage("Click Edit before saving.");
      return;
    }

    if (errorCount > 0) {
      setStatusMessage("Fix validation errors before saving.");
      return;
    }

    setIsMutating(true);
    setStatusMessage("Saving...");

    try {
      const response = await updateTemplateDraft({
        templateId,
        source,
        dataSource,
        baseVersion: version,
      });

      if (!response.success) {
        setStatusMessage(response.error);
        return;
      }

      setVersion(response.data.version);
      setWorkflowStatus(response.data.status);
      setSelectedVersionSlot("current");
      setIsEditing(false);
      setStatusMessage("Saved to database");
      router.refresh();
    } finally {
      setIsMutating(false);
    }
  };

  const resetDraft = () => {
    if (!isEditing) {
      setStatusMessage("Click Edit before resetting draft content.");
      return;
    }

    setDraft({ source: sampleTemplate, dataSource: defaultDataSource });
    const nextPipeline = buildPipeline(sampleTemplate, defaultDataSource);
    setPipeline(nextPipeline);
    setLastGoodAst(nextPipeline.ast);
    setStatusMessage("Reset locally (unsaved)");
  };

  const refreshPreview = () => {
    const next = buildPipeline(source, dataSource);
    setPipeline(next);
    if (!next.diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
      setLastGoodAst(next.ast);
    }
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

  const visibleAst = errorCount ? lastGoodAst : pipeline.ast;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-100 text-slate-950">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-48 rounded-md border bg-background px-3 py-1.5 text-sm font-medium">{templateName}</div>
          <Select
            value={effectiveSelectedVersionSlot}
            onValueChange={(value) => {
              const nextValue = value as VersionSlot;
              setSelectedVersionSlot(nextValue);
              setIsEditing(false);
              if (nextValue === "next_draft") {
                setStatusMessage(`Draft v${version + 1} selected. Click Edit to start.`);
                return;
              }
              setStatusMessage("Viewing current saved version.");
            }}
          >
            <SelectTrigger className="h-8 w-45 bg-background text-xs">
              <SelectValue placeholder="Select version" />
            </SelectTrigger>
            <SelectContent>
              {versionOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-slate-500">{statusLabelMap[activeVersionOption.status]} · {statusMessage}</span>
          {revisionQuery ? <Badge variant="outline">route v={revisionQuery}</Badge> : null}
          <div className="flex items-center gap-1">
            {templateLabels.map((label) => (
              <Badge key={label} variant="secondary">
                {label}
              </Badge>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className={cn("flex items-center gap-1 text-sm", errorCount ? "text-red-600" : "text-slate-500")}>
            {errorCount ? <HugeiconsIcon icon={AlertCircleIcon} data-icon="inline-start" /> : null}
            {errorCount} errors
          </div>
          <Button variant="outline" size="sm" onClick={refreshPreview}>
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} data-icon="inline-start" />
            Preview
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPdf} disabled={errorCount > 0}>
            <HugeiconsIcon icon={Download01Icon} data-icon="inline-start" />
            PDF
          </Button>

          <Button
            variant={isEditing ? "secondary" : "default"}
            size="sm"
            onClick={() => {
              if (isEditing) {
                setIsEditing(false);
                setStatusMessage("Editing paused.");
                return;
              }

              if (!canEditSelectedVersion) {
                setStatusMessage("Select the draft version to edit.");
                return;
              }

              setIsEditing(true);
              setStatusMessage(`Editing ${activeVersionOption.label}`);
            }}
            disabled={isMutating}
          >
            <HugeiconsIcon icon={PencilEdit02Icon} data-icon="inline-start" />
            {isEditing ? "Stop Editing" : "Edit"}
          </Button>

          {workflowStatus === "draft" ? (
            <Button variant="secondary" size="sm" onClick={submitForApproval} disabled={isMutating || isEditing}>
              <HugeiconsIcon icon={ArrowReloadHorizontalIcon} data-icon="inline-start" />
              Request Approval
            </Button>
          ) : null}

          {workflowStatus === "pending_approval" ? (
            <Button variant="secondary" size="sm" onClick={approveAndPublish} disabled={isMutating || isEditing}>
              <HugeiconsIcon icon={CheckmarkCircle01Icon} data-icon="inline-start" />
              Approve & Publish
            </Button>
          ) : null}

          <Button variant="default" size="sm" onClick={saveDraft} disabled={isMutating || !isEditing || errorCount > 0}>
            <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
            {isMutating ? "Saving" : "Save"}
          </Button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 overflow-hidden grid-cols-1 lg:grid-cols-[minmax(360px,1fr)_minmax(420px,1fr)]">
        <section className="min-h-0 overflow-hidden border-r bg-white">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full min-h-0 gap-0 overflow-hidden">
            <div className="flex shrink-0 items-center justify-between border-b px-2 py-1">
              <TabsList variant="line">
                <TabsTrigger value="code">Code</TabsTrigger>
                <TabsTrigger value="data">Sample Data</TabsTrigger>
                <TabsTrigger value="errors">Errors ({errorCount})</TabsTrigger>
              </TabsList>
              <div className="flex items-center gap-2">
                {activeTab === "code" ? (
                  <Toggle
                    aria-label="Toggle line numbers"
                    pressed={lineNumbersEnabled}
                    size="sm"
                    variant="outline"
                    onPressedChange={setLineNumbersEnabled}
                  >
                    Lines
                  </Toggle>
                ) : null}
                <Button variant="ghost" size="sm" onClick={resetDraft}>
                  <HugeiconsIcon icon={ArchiveRestoreIcon} data-icon="inline-start" />
                  Reset
                </Button>
              </div>
            </div>

            <TabsContent value="code" className="min-h-0 overflow-hidden">
              <CodeMirrorDslEditor
                ref={editorApiRef}
                source={source}
                ast={pipeline.ast}
                diagnostics={diagnostics}
                lineNumbersEnabled={lineNumbersEnabled}
                readOnly={!isEditing}
                onChange={(nextSource) => setDraft((value) => ({ ...value, source: nextSource }))}
                onRunValidation={refreshPreview}
              />
            </TabsContent>
            <TabsContent value="data" className="min-h-0 overflow-hidden">
              <textarea
                aria-label="Sample statement data"
                className={cn(
                  "h-full w-full resize-none border-0 p-4 font-mono text-[13px] leading-5 outline-none",
                  isEditing ? "bg-slate-50" : "cursor-not-allowed bg-slate-100 text-slate-500"
                )}
                spellCheck={false}
                value={dataSource}
                readOnly={!isEditing}
                onChange={(event) => setDraft((value) => ({ ...value, dataSource: event.target.value }))}
              />
            </TabsContent>
            <TabsContent value="errors" className="min-h-0 overflow-auto bg-slate-50 p-4">
              <DiagnosticsPanel diagnostics={diagnostics} />
            </TabsContent>
          </Tabs>
        </section>

        <section className="flex min-h-0 flex-col overflow-hidden bg-slate-100">
          <div className="flex shrink-0 items-center justify-between border-b bg-white px-4 py-2 text-sm">
            <span className="text-slate-600">Preview</span>
            <div className="flex items-center gap-3">
              <button className="font-semibold" type="button" onClick={() => setZoom((value) => Math.max(0.55, value - 0.05))}>
                -
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button className="font-semibold" type="button" onClick={() => setZoom((value) => Math.min(1.1, value + 0.05))}>
                +
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}>
              <AstRenderer ast={visibleAst} data={pipeline.data} previewRef={previewRef} />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function DiagnosticsPanel({ diagnostics }: { diagnostics: Diagnostic[] }) {
  if (!diagnostics.length) {
    return (
      <Card size="sm">
        <CardHeader>
          <CardTitle>No validation errors</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">The current DSL parses cleanly against the sample data.</CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {diagnostics.map((diagnostic, index) => (
        <Card key={`${diagnostic.line}-${diagnostic.column}-${index}`} size="sm" className="rounded-lg">
          <CardContent className="flex flex-col gap-1">
            <div className="text-sm font-medium text-red-600">
              {diagnostic.code} · Line {diagnostic.line}, column {diagnostic.column}
            </div>
            <div className="text-sm text-slate-700">{diagnostic.message}</div>
            <div className="text-xs text-muted-foreground">Source: {diagnostic.source}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
