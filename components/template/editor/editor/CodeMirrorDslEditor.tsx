"use client";

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { defaultKeymap, history, historyKeymap, redo, undo } from "@codemirror/commands";
import { bracketMatching, foldGutter, syntaxTree } from "@codemirror/language";
import { lintGutter, setDiagnostics, type Diagnostic as CodeMirrorDiagnostic } from "@codemirror/lint";
import { Compartment, EditorState, Annotation, Transaction } from "@codemirror/state";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { getTemplateCapabilityManifest } from "../dsl/manifest";
import { normalizeDslSource } from "../dsl/normalize";
import { parseLezerCst } from "../dsl/lezer/adapter";
import { dslLanguageSupport } from "../dsl/lezer/language";
import type { Diagnostic, DslAst, DslNode } from "../dsl/types";
import type { EditorDiagnostic, EditorEdit, EditorSnapshot, TemplateEditorApi } from "./api";
import { getTagRange } from "./tag-rewriter";
import { useTemplateEditorStore } from "@/stores/templateEditorStore";

type CodeMirrorDslEditorProps = {
  source: string;
  ast: DslAst;
  diagnostics: Diagnostic[];
  lineNumbersEnabled: boolean;
  lineWrappingEnabled?: boolean;
  readOnly?: boolean;
  maxUpdateFrequencyMs?: number;
  onChange(source: string): void;
  onRunValidation?: () => void;
  onOpenSearch?: () => void;
  onCursorChange?: (position: { line: number; column: number }) => void;
};

const originAnnotation = Annotation.define<string>();
const transactionIdAnnotation = Annotation.define<string>();

const lineNumberCompartment = new Compartment();
const readOnlyCompartment = new Compartment();
const lineWrappingCompartment = new Compartment();

const toEditorDiagnostics = (diagnostics: Diagnostic[]): EditorDiagnostic[] =>
  diagnostics.map((diagnostic) => ({
    schemaVersion: "1.0",
    ...diagnostic,
  }));

const toCodeMirrorDiagnostics = (diagnostics: Diagnostic[], docLength: number): CodeMirrorDiagnostic[] =>
  diagnostics.map((diagnostic) => {
    const from = Math.max(0, Math.min(diagnostic.offset, docLength));
    const to = Math.max(from, Math.min(from + 1, docLength));

    return {
      from,
      to,
      severity: diagnostic.severity,
      message: `${diagnostic.code}: ${diagnostic.message}`,
      actions: diagnostic.quickFixes?.map((quickFix) => ({
        name: quickFix.title,
        apply() { },
      })),
    };
  });

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "var(--muted)",
    color: "var(--foreground)",
    fontSize: "13px",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "20px",
  },
  ".cm-content": {
    padding: "16px",
  },
  ".cm-line": {
    paddingLeft: "8px",
  },
  ".cm-gutters": {
    backgroundColor: "var(--background)",
    borderRight: "1px solid var(--border)",
    color: "var(--muted-foreground)",
  },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "var(--accent)",
  },
  ".cm-foldGutter, .cm-lineNumbers": {
    color: "var(--muted-foreground)",
  },
  ".cm-lintRange-error": {
    backgroundImage: "linear-gradient(45deg, transparent 65%, var(--destructive) 80%, transparent 90%)",
  },
});

function findNodeAtOffset(ast: DslAst, source: string, offset: number): DslNode | null {
  let matchedNode: DslNode | null = null;

  function traverse(node: DslNode) {
    if (node.type !== "Root") {
      const range = getTagRange(source, node.loc.offset);
      if (range && offset >= range.from && offset <= range.to) {
        matchedNode = node;
        return;
      }
    }

    for (const child of node.children) {
      if (child && "children" in child) {
        traverse(child);
        if (matchedNode) return;
      }
    }
  }

  traverse(ast);
  return matchedNode;
}

export const CodeMirrorDslEditor = forwardRef<TemplateEditorApi, CodeMirrorDslEditorProps>(function CodeMirrorDslEditor(
  {
    source,
    ast,
    diagnostics,
    lineNumbersEnabled,
    lineWrappingEnabled = true,
    readOnly = false,
    maxUpdateFrequencyMs = 120,
    onChange,
    onRunValidation,
    onOpenSearch,
    onCursorChange,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const sourceRef = useRef(source);
  const astRef = useRef(ast);
  const diagnosticsRef = useRef(toEditorDiagnostics(diagnostics));
  const onChangeRef = useRef(onChange);
  const onOpenSearchRef = useRef(onOpenSearch);
  const onCursorChangeRef = useRef(onCursorChange);
  const revisionRef = useRef(0);
  const throttleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialSourceRef = useRef(source);
  const initialDiagnosticsRef = useRef(diagnostics);
  const initialLineNumbersEnabledRef = useRef(lineNumbersEnabled);
  const initialLineWrappingEnabledRef = useRef(lineWrappingEnabled);
  const initialReadOnlyRef = useRef(readOnly);
  const subscribersRef = useRef({
    source: new Set<(source: string) => void>(),
    diagnostics: new Set<(diagnostics: EditorDiagnostic[]) => void>(),
    ast: new Set<(ast: DslAst) => void>(),
    validation: new Set<(diagnostics: EditorDiagnostic[]) => void>(),
    snapshot: new Set<(snapshot: EditorSnapshot) => void>(),
  });
  const [, forceApiRefresh] = useState(0);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onOpenSearchRef.current = onOpenSearch;
  }, [onOpenSearch]);

  useEffect(() => {
    onCursorChangeRef.current = onCursorChange;
  }, [onCursorChange]);

  const baseExtensions = useMemo(
    () => [
      dslLanguageSupport(),
      history(),
      bracketMatching(),
      foldGutter(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      lintGutter(),
      keymap.of([
        {
          key: "Mod-f",
          run: () => {
            onOpenSearchRef.current?.();
            return true;
          },
        },
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      editorTheme,
      EditorView.updateListener.of((update) => {
        if (update.selectionSet || update.docChanged) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          onCursorChangeRef.current?.({ line: line.number, column: head - line.from + 1 });

          // Synchronize selection back to visual editor
          const currentSource = update.state.doc.toString();
          const nodeAtCursor = findNodeAtOffset(astRef.current, currentSource, head);
          const { selectedNode, setSelectedNode } = useTemplateEditorStore.getState();
          if (nodeAtCursor && selectedNode?.loc.offset !== nodeAtCursor.loc.offset) {
            setSelectedNode(nodeAtCursor);
          }
        }

        if (!update.docChanged) {
          return;
        }

        const nextSource = update.state.doc.toString();
        sourceRef.current = nextSource;
        revisionRef.current += 1;
        subscribersRef.current.source.forEach((cb) => cb(nextSource));

        if (throttleRef.current) {
          clearTimeout(throttleRef.current);
        }

        throttleRef.current = setTimeout(() => {
          onChangeRef.current(nextSource);
          forceApiRefresh((value) => value + 1);
        }, maxUpdateFrequencyMs);
      }),
    ],
    [maxUpdateFrequencyMs]
  );

  const buildSnapshot = (): EditorSnapshot => ({
    schemaVersion: "1.0",
    source: sourceRef.current,
    ast: astRef.current,
    diagnostics: diagnosticsRef.current,
    cursor: (() => {
      const view = viewRef.current;
      if (!view) {
        return { from: 0, to: 0 };
      }
      return { from: view.state.selection.main.from, to: view.state.selection.main.to };
    })(),
    timestamp: Date.now(),
    revision: revisionRef.current,
  });

  useImperativeHandle(
    ref,
    (): TemplateEditorApi => ({
      getSnapshot: buildSnapshot,
      getSource: () => sourceRef.current,
      getAst: () => astRef.current,
      getDiagnostics: (filter) =>
        diagnosticsRef.current.filter(
          (diagnostic) =>
            (!filter?.source || diagnostic.source === filter.source) &&
            (!filter?.severity || diagnostic.severity === filter.severity)
        ),
      getSyntaxTreeSnapshot: () => ({ schemaVersion: "1.0", tree: syntaxTree(viewRef.current?.state ?? EditorState.create()).toString() }),
      getSyntaxTree: () => parseLezerCst(sourceRef.current),
      getCursorContext: () => {
        const view = viewRef.current;
        const offset = view?.state.selection.main.head ?? 0;
        const line = view?.state.doc.lineAt(offset);
        return {
          offset,
          lineText: line?.text ?? "",
          before: sourceRef.current.slice(Math.max(0, offset - 160), offset),
          after: sourceRef.current.slice(offset, offset + 160),
        };
      },
      getSelectionContext: () => {
        const view = viewRef.current;
        const selection = view?.state.selection.main;
        const from = selection?.from ?? 0;
        const to = selection?.to ?? 0;
        return { from, to, text: sourceRef.current.slice(from, to) };
      },
      getTemplateMetadata: getTemplateCapabilityManifest,
      applyEdits: (edits: EditorEdit[], opts) => {
        const view = viewRef.current;
        if (!view || readOnly) {
          return;
        }

        if (opts?.expectedRevision !== undefined && opts.expectedRevision !== revisionRef.current) {
          return;
        }

        const ordered = [...edits].sort((a, b) => a.from - b.from);
        const transactionId = opts?.transactionId ?? `tx-${revisionRef.current}-${ordered.length}`;
        view.dispatch({
          changes: ordered,
          annotations: [
            originAnnotation.of(opts?.origin ?? "ai-edit"),
            transactionIdAnnotation.of(transactionId),
            Transaction.userEvent.of(opts?.origin ?? "input.ai"),
          ],
        });
      },
      formatDocument: () => {
        const view = viewRef.current;
        if (!view || readOnly) {
          return;
        }
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: normalizeDslSource(view.state.doc.toString()) },
          annotations: [originAnnotation.of("format-document"), transactionIdAnnotation.of(`format-${revisionRef.current}`)],
        });
      },
      undo: () => {
        const view = viewRef.current;
        if (view && !readOnly) {
          undo(view);
        }
      },
      redo: () => {
        const view = viewRef.current;
        if (view && !readOnly) {
          redo(view);
        }
      },
      runValidation: () => onRunValidation?.(),
      requestCompletions: () => {
        const manifest = getTemplateCapabilityManifest();
        return [
          ...manifest.allowedTags.map((label) => ({ label, type: "tag" as const })),
          ...Object.values(manifest.attrs)
            .flatMap((attrs) => [...attrs.required, ...attrs.optional])
            .filter((value, index, all) => all.indexOf(value) === index)
            .map((label) => ({ label, type: "attr" as const })),
        ];
      },
      onSourceChanged: (cb) => {
        subscribersRef.current.source.add(cb);
        return () => subscribersRef.current.source.delete(cb);
      },
      onDiagnosticsChanged: (cb) => {
        subscribersRef.current.diagnostics.add(cb);
        return () => subscribersRef.current.diagnostics.delete(cb);
      },
      onAstChanged: (cb) => {
        subscribersRef.current.ast.add(cb);
        return () => subscribersRef.current.ast.delete(cb);
      },
      onValidationChanged: (cb) => {
        subscribersRef.current.validation.add(cb);
        return () => subscribersRef.current.validation.delete(cb);
      },
      onSnapshotChanged: (cb) => {
        subscribersRef.current.snapshot.add(cb);
        return () => subscribersRef.current.snapshot.delete(cb);
      },
    }),
    [onRunValidation, readOnly]
  );

  useEffect(() => {
    if (!hostRef.current || viewRef.current) {
      return;
    }

    const state = EditorState.create({
      doc: initialSourceRef.current,
      extensions: [
        lineNumberCompartment.of(initialLineNumbersEnabledRef.current ? lineNumbers() : []),
        lineWrappingCompartment.of(initialLineWrappingEnabledRef.current ? EditorView.lineWrapping : []),
        readOnlyCompartment.of(EditorState.readOnly.of(initialReadOnlyRef.current)),
        ...baseExtensions,
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    view.dispatch(setDiagnostics(view.state, toCodeMirrorDiagnostics(initialDiagnosticsRef.current, view.state.doc.length)));

    return () => {
      if (throttleRef.current) {
        clearTimeout(throttleRef.current);
      }
      view.destroy();
      viewRef.current = null;
    };
  }, [baseExtensions]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || source === view.state.doc.toString()) {
      sourceRef.current = source;
      return;
    }

    sourceRef.current = source;
    revisionRef.current += 1;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: source },
      annotations: [originAnnotation.of("external-source-sync"), transactionIdAnnotation.of(`sync-${revisionRef.current}`)],
    });
  }, [source]);

  useEffect(() => {
    const view = viewRef.current;
    view?.dispatch({ effects: lineNumberCompartment.reconfigure(lineNumbersEnabled ? lineNumbers() : []) });
  }, [lineNumbersEnabled]);

  useEffect(() => {
    const view = viewRef.current;
    view?.dispatch({ effects: lineWrappingCompartment.reconfigure(lineWrappingEnabled ? EditorView.lineWrapping : []) });
  }, [lineWrappingEnabled]);

  useEffect(() => {
    const view = viewRef.current;
    view?.dispatch({ effects: readOnlyCompartment.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  useEffect(() => {
    astRef.current = ast;
    subscribersRef.current.ast.forEach((cb) => cb(ast));
  }, [ast]);

  useEffect(() => {
    const nextDiagnostics = toEditorDiagnostics(diagnostics);
    diagnosticsRef.current = nextDiagnostics;
    subscribersRef.current.diagnostics.forEach((cb) => cb(nextDiagnostics));
    subscribersRef.current.validation.forEach((cb) => cb(nextDiagnostics));

    const view = viewRef.current;
    if (view) {
      view.dispatch(setDiagnostics(view.state, toCodeMirrorDiagnostics(diagnostics, view.state.doc.length)));
    }
  }, [diagnostics]);

  useEffect(() => {
    const snapshot = buildSnapshot();
    subscribersRef.current.snapshot.forEach((cb) => cb(snapshot));
  });

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden bg-muted" />;
});
