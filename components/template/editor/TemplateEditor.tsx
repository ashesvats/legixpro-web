"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArchiveRestoreIcon,
  ArrowReloadHorizontalIcon,
  Download01Icon,
  FloppyDiskIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { parseDsl } from "./dsl/parser";
import type { Diagnostic, DslAst, StatementData } from "./dsl/types";
import { validateAst } from "./dsl/validator";
import { createPdfExportClone } from "./editor/pdf-export";
import { localStorageTemplateAdapter } from "./editor/storage";
import { AstRenderer } from "./renderer/AstRenderer";
import { sampleData, sampleTemplate } from "./samples";

type PipelineState = {
  ast: DslAst;
  diagnostics: Diagnostic[];
  data: StatementData;
  dataDiagnostics: Diagnostic[];
};

const defaultDataSource = JSON.stringify(sampleData, null, 2);

const loadInitialDraft = () => {
  const stored = localStorageTemplateAdapter.load();

  if (!stored) {
    return {
      source: sampleTemplate,
      dataSource: defaultDataSource,
      status: "Draft",
    };
  }

  return {
    source: stored.source || sampleTemplate,
    dataSource: stored.dataSource || defaultDataSource,
    status: "Restored local draft",
  };
};

const parseJsonData = (source: string): { data: StatementData; diagnostics: Diagnostic[] } => {
  try {
    return { data: JSON.parse(source) as StatementData, diagnostics: [] };
  } catch (error) {
    return {
      data: sampleData,
      diagnostics: [
        {
          severity: "error",
          message: error instanceof Error ? `Sample data JSON: ${error.message}` : "Sample data JSON is invalid",
          line: 1,
          column: 1,
        },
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

export default function TemplateEditor() {
  const [draft, setDraft] = useState(loadInitialDraft);
  const [activeTab, setActiveTab] = useState("code");
  const [status, setStatus] = useState(draft.status);
  const [zoom, setZoom] = useState(0.85);
  const [pipeline, setPipeline] = useState<PipelineState>(() => buildPipeline(draft.source, draft.dataSource));
  const [lastGoodAst, setLastGoodAst] = useState<DslAst>(pipeline.ast);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const cycleRef = useRef(0);
  const source = draft.source;
  const dataSource = draft.dataSource;

  const diagnostics = useMemo(() => [...pipeline.dataDiagnostics, ...pipeline.diagnostics], [pipeline]);
  const errorCount = diagnostics.filter((diagnostic) => diagnostic.severity === "error").length;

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

  const saveDraft = () => {
    localStorageTemplateAdapter.save({ source, dataSource });
    setStatus("Saved locally");
  };

  const resetDraft = () => {
    localStorageTemplateAdapter.clear();
    setDraft({ source: sampleTemplate, dataSource: defaultDataSource, status: "Reset to defaults" });
    const nextPipeline = buildPipeline(sampleTemplate, defaultDataSource);
    setPipeline(nextPipeline);
    setLastGoodAst(nextPipeline.ast);
    setStatus("Reset to defaults");
  };

  const refreshPreview = () => {
    const next = buildPipeline(source, dataSource);
    setPipeline(next);
    if (!next.diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
      setLastGoodAst(next.ast);
    }
    setStatus("Preview refreshed");
  };

  const downloadPdf = async () => {
    if (!previewRef.current) {
      return;
    }

    setStatus("Preparing PDF");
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

      setStatus("PDF downloaded");
    } catch (error) {
      console.error("PDF export failed", error);
      setStatus("PDF export failed");
    } finally {
      exportClone.cleanup();
    }
  };

  const visibleAst = errorCount ? lastGoodAst : pipeline.ast;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-950">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-48 rounded-md border bg-background px-3 py-1.5 text-sm font-medium">Untitled statement</div>
          <span className="text-sm text-slate-500">v1 · {status}</span>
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
          <Button variant="default" size="sm" onClick={saveDraft}>
            <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
            Save
          </Button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(360px,1fr)_minmax(420px,1fr)]">
        <section className="min-h-[48vh] border-r bg-white lg:min-h-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full gap-0">
            <div className="flex items-center justify-between border-b px-2 py-1">
              <TabsList variant="line">
                <TabsTrigger value="code">Code</TabsTrigger>
                <TabsTrigger value="data">Sample Data</TabsTrigger>
                <TabsTrigger value="errors">Errors ({errorCount})</TabsTrigger>
              </TabsList>
              <Button variant="ghost" size="sm" onClick={resetDraft}>
                <HugeiconsIcon icon={ArchiveRestoreIcon} data-icon="inline-start" />
                Reset
              </Button>
            </div>

            <TabsContent value="code" className="h-[calc(100vh-91px)] min-h-96">
              <textarea
                aria-label="DSL template source"
                className="h-full w-full resize-none border-0 bg-slate-50 p-4 font-mono text-[13px] leading-5 outline-none"
                spellCheck={false}
                value={source}
                onChange={(event) => setDraft((value) => ({ ...value, source: event.target.value }))}
              />
            </TabsContent>
            <TabsContent value="data" className="h-[calc(100vh-91px)] min-h-96">
              <textarea
                aria-label="Sample statement data"
                className="h-full w-full resize-none border-0 bg-slate-50 p-4 font-mono text-[13px] leading-5 outline-none"
                spellCheck={false}
                value={dataSource}
                onChange={(event) => setDraft((value) => ({ ...value, dataSource: event.target.value }))}
              />
            </TabsContent>
            <TabsContent value="errors" className="h-[calc(100vh-91px)] min-h-96 overflow-auto bg-slate-50 p-4">
              <DiagnosticsPanel diagnostics={diagnostics} />
            </TabsContent>
          </Tabs>
        </section>

        <section className="flex min-h-[60vh] flex-col bg-slate-100">
          <div className="flex items-center justify-between border-b bg-white px-4 py-2 text-sm">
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
          <div className="flex-1 overflow-auto">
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
              Line {diagnostic.line}, column {diagnostic.column}
            </div>
            <div className="text-sm text-slate-700">{diagnostic.message}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
