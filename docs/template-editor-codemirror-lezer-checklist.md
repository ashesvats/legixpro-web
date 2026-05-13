# CodeMirror + Lezer Template Editor Checklist

## Phase 0: Guardrails First

- [x] Freeze parser and AST public contracts: `parseDsl(source)` still returns the current `ParseResult` shape with `ast` and `diagnostics`.
- [x] Keep existing preview/export pipeline behavior unchanged.
- [x] Keep existing validator responsibilities unchanged.
- [x] Keep existing save/reset/local persistence behavior unchanged.
- [x] Add parser engine feature flag: `legacy` or `lezer`.
- [x] Define parity criteria: golden samples must preserve AST shape and diagnostics must be same or better.

## Phase 1: Lezer Parser Foundation

- [x] Add CodeMirror and Lezer runtime dependencies.
- [x] Add `@lezer/generator` as a dev dependency.
- [x] Create DSL grammar folder and grammar file.
- [x] Add parser generation script and generated parser output.
- [x] Implement CST-to-AST adapter that emits the current AST shape.
- [x] Keep legacy tokenizer/parser modules available.

## Phase 2: Diagnostics Quality Model

- [x] Introduce diagnostic codes.
- [x] Add severity and source fields.
- [x] Make offset canonical while preserving line/column for UI compatibility.
- [x] Derive line/column from offset.
- [x] Add optional quick-fix hint field.

## Phase 3: CodeMirror Editor Integration

- [x] Replace DSL textarea with a CodeMirror wrapper.
- [x] Add DSL language support and highlighting for tags, attrs, strings, text, and interpolations.
- [x] Wire lint diagnostics to inline markers and gutter.
- [x] Add line-number toggle using a compartment.
- [x] Keep diagnostics panel as the full-message source of truth.
- [x] Ensure clean editor mount/unmount lifecycle.

## Phase 4: Editor AI Bridge API

- [x] Expose typed editor API from the CodeMirror wrapper.
- [x] Add pull methods for source, AST, diagnostics, syntax tree, cursor, selection, and metadata.
- [x] Add push events for source, diagnostics, AST, validation, and snapshot changes.
- [x] Add action methods for edits, formatting, validation, and completions.
- [x] Add read-only mode, throttled updates, revision checks, and transaction IDs.
- [x] Add stable JSON schema version fields for snapshots and diagnostics.

## Phase 5: AI Template Generation Readiness

- [x] Build template capability manifest.
- [x] Add normalization pass for attributes, whitespace, and interpolation spacing.
- [x] Add auto-repair loop interface.
- [x] Add completion metadata from manifest rules.
- [x] Add deterministic prompt context generator.

## Phase 6: Verification Checklist

- [x] Add parser fixture/parity tests.
- [x] Add parse+validate perf budget check.
- [x] Add diagnostic telemetry counters.
- [x] Add undo-safe AI edit transactions with origin labels.
- [x] Add schema/version migration notes.
- [x] Lint passes.
- [x] Type-check/build passes.
- [ ] Manual: sample renders.
- [ ] Manual: syntax highlighting visible.
- [ ] Manual: line numbers toggle works.
- [ ] Manual: malformed DSL shows inline + gutter markers.
- [ ] Manual: diagnostics panel still shows line/column.
- [ ] Manual: valid DSL clears markers.
- [ ] Manual: save/reload/reset/preview/pdf still work.

## Migration Notes

- Parser feature flag: set `NEXT_PUBLIC_TEMPLATE_DSL_PARSER=lezer` to opt into the Lezer engine. The default remains `legacy`.
- Snapshot schema version: `1.0`.
- Diagnostic schema version: `1.0`.
- AST schema: current stable `DslAst` node shape. Future DSL changes should add adapters rather than changing existing node fields in place.
