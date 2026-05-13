import type { Tree } from "@lezer/common";
import type { Diagnostic, DslAst } from "../dsl/types";
import type { TemplateCapabilityManifest } from "../dsl/manifest";

export type EditorDiagnostic = Diagnostic & {
  schemaVersion: "1.0";
};

export type EditorSnapshot = {
  schemaVersion: "1.0";
  source: string;
  ast: DslAst;
  diagnostics: EditorDiagnostic[];
  cursor: { from: number; to: number };
  timestamp: number;
  revision: number;
};

export type EditorEdit = {
  from: number;
  to: number;
  insert: string;
};

export type ApplyEditsOptions = {
  origin?: string;
  expectedRevision?: number;
  transactionId?: string;
};

export type CursorContext = {
  offset: number;
  lineText: string;
  before: string;
  after: string;
};

export type SelectionContext = {
  from: number;
  to: number;
  text: string;
};

export type TemplateEditorApi = {
  getSnapshot(): EditorSnapshot;
  getSource(): string;
  getAst(): DslAst;
  getDiagnostics(filter?: { source?: Diagnostic["source"]; severity?: Diagnostic["severity"] }): EditorDiagnostic[];
  getSyntaxTreeSnapshot(): { schemaVersion: "1.0"; tree: string };
  getSyntaxTree(): Tree;
  getCursorContext(): CursorContext;
  getSelectionContext(): SelectionContext;
  getTemplateMetadata(): TemplateCapabilityManifest;
  applyEdits(edits: EditorEdit[], opts?: ApplyEditsOptions): void;
  formatDocument(): void;
  undo(): void;
  redo(): void;
  runValidation(): void;
  requestCompletions(position: number, context?: unknown): Array<{ label: string; type: "tag" | "attr" }>;
  onSourceChanged(cb: (source: string) => void): () => void;
  onDiagnosticsChanged(cb: (diagnostics: EditorDiagnostic[]) => void): () => void;
  onAstChanged(cb: (ast: DslAst) => void): () => void;
  onValidationChanged(cb: (diagnostics: EditorDiagnostic[]) => void): () => void;
  onSnapshotChanged(cb: (snapshot: EditorSnapshot) => void): () => void;
};
