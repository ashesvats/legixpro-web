# Template Editor Technical Reference

This document is the concise technical source of truth for changing template editor behavior. It covers the current DSL and AST pipeline, parsing paths, diagnostics, and renderer boundaries. Keep this document short and use the referenced files for implementation detail.

The codebase uses `DSL` and `AST` terminology. This document treats editor internals in those terms.

## Scope

Use this document when changing:

- tokenizer or parser behavior
- AST contracts
- validation rules
- expression resolution
- rendering behavior for DSL tags
- editor integration, diagnostics wiring, or PDF export support

For authoring templates, see `docs/TEMPLATE.md`.

For the target editor redesign and richer template-definition model planned for the next refactor, see `docs/STATEMENT_TEMPLATE_EDITOR_REFACTOR.md`.

## Entry Points

- route: `app/template/page.tsx`
- editor UI: `components/template/editor/TemplateEditor.tsx`
- public feature export: `components/template/editor/index.ts`
- sample DSL and sample data: `components/template/editor/samples.ts`

## Layer Boundaries

The editor is intentionally split into three layers:

- `dsl/`: source text to tokens, AST, diagnostics, manifest, normalization, and expression helpers
- `renderer/`: AST to React preview pages
- `editor/`: UI orchestration, CodeMirror integration, version lifecycle wiring, and PDF export helpers

Preserve these boundaries:

- parser code must not depend on browser editor state
- renderer code must not parse source or read local persistence
- editor UI should orchestrate, not reimplement parser or renderer logic

## Pipeline

Current runtime flow:

1. `TemplateEditor.tsx` owns `draft.definition`.
2. `definition.presentation.dsl` and `definition.preview.sampleData` are mirrored into the pipeline inputs.
3. Sample JSON is parsed by `parseJsonData()`.
4. DSL source is parsed by `parseDsl()`.
5. `validateAst(ast, data)` adds semantic layout diagnostics.
6. `validateStatementTemplateDefinition()` adds section-aware checks for data contract, audience, runtime, and workflow metadata.
7. When there are no layout errors, `lastGoodAst` is updated.
8. `AstRenderer` renders the current AST or falls back to `lastGoodAst` if the current source is invalid.
9. PDF export clones the preview DOM and exports rendered pages only.

Important behavior:

- parser output is returned even when diagnostics exist
- diagnostics are non-fatal whenever execution can continue safely
- preview resilience depends on `lastGoodAst`

## AST And Diagnostics

Canonical contracts live in `components/template/editor/dsl/types.ts`.

Core shapes:

- `DslAst` is the root node with `type: "Root"`
- `DslNode` contains `type`, `loc`, `attrs`, and `children`
- text nodes use `TextNode`
- interpolation nodes use `Interpolation`
- diagnostics use `code`, `source`, `severity`, `message`, `offset`, `line`, `column`, and optional quick fixes

Location model:

- `line`: 1-based
- `column`: 1-based
- `offset`: 0-based

Do not change these contracts casually. Parser, validator, editor diagnostics, and AI/editor API surfaces depend on them.

## Parsing

Current parser engines:

- `legacy`: tokenizer plus stack-based parser
- `lezer`: Lezer CST plus adapter back into the current AST shape

Engine selection lives in `components/template/editor/dsl/parser.ts` through `getParserEngine()`. The environment flag `NEXT_PUBLIC_TEMPLATE_DSL_PARSER=lezer` enables the Lezer path.

### Tokenizer Responsibilities

Owned by `components/template/editor/dsl/tokenizer.ts`.

- scan source left to right
- emit `tag-open`, `tag-close`, `tag-self-close`, `text`, and `interpolation`
- preserve source locations
- parse tag attributes into `Record<string, string | true>`
- report lexical diagnostics such as malformed tags or unclosed interpolations

### Parser Responsibilities

Owned by `components/template/editor/dsl/parser.ts` and `components/template/editor/dsl/lezer/adapter.ts`.

- build the current `DslAst`
- maintain structural nesting
- preserve recoverable diagnostics
- allow unknown tags through parsing so validation can report them consistently

If behavior changes, keep both parser paths aligned on AST shape and diagnostics intent.

## Validation

Owned by `components/template/editor/dsl/validator.ts`.

Current semantic validation includes:

- unknown tags
- missing required attributes
- invalid child rules for `Table`
- unresolved statically checkable data paths
- missing top-level `Page`

The statement-template contract is intentionally strict:

- `customer.*`
- `transactions.0.*`
- row-local transaction fields inside `Table source="transactions"` and `Each source="transactions"`

The capability manifest in `components/template/editor/dsl/manifest.ts` is the compact source for:

- allowed tags
- required and optional attrs
- nesting rules
- data-path attrs
- supported parser engines

When extending the DSL, update validator rules and manifest-backed capability data together.

## Expression Resolution

Owned by `components/template/editor/dsl/evaluate.ts`.

Supported behavior:

- dot-path traversal
- numeric array indexing
- row-local transaction field lookup inside transaction tables and loops
- formatter pipes

Current formatters:

- `currency`
- `date`
- `number`
- `text`

Security rule:

- do not introduce `eval`, `Function`, or arbitrary JavaScript execution

## Renderer

Owned by `components/template/editor/renderer/AstRenderer.tsx`.

Renderer responsibilities:

- render one preview page per top-level `Page`
- resolve paths and format values at runtime
- implement control-flow tags such as `If`, `Each`, and `Table`

Current notable behavior:

- `Image` uses `img`, not `next/image`
- `QR` is a deterministic placeholder, not a real QR encoder
- `Table` derives cells from child `Column` nodes
- `Each` exposes the current transaction row as row-local fields while still preserving the named loop binding

## Editor Integration

Primary UI owner: `components/template/editor/TemplateEditor.tsx`.

Code editor integration: `components/template/editor/editor/CodeMirrorDslEditor.tsx`.

Current editor details:

- CodeMirror 6 is the active DSL editor surface
- inline diagnostics are adapted from template diagnostics by offset
- the editor API exposes source, AST, diagnostics, syntax tree, edits, formatting, completions, and snapshot metadata
- completions and metadata are derived from the template capability manifest
- template persistence is now centered on `statement-template-definition.ts`, with `source` and `dataSource` kept as compatibility mirrors

PDF export helper: `components/template/editor/editor/pdf-export.ts`.

Current export behavior:

- clone the rendered preview DOM
- copy a safe subset of computed styles
- normalize unsupported CSS color functions before export

## Structured Sections

The statement editor is now organized into these sections:

- `Layout`
- `Data Contract` — detected customer and transaction fields are derived from DSL references, with optional advanced overrides for extra required fields
- `Audience` — saved filter references and filter requirements for statement execution
- `Runtime`
- `Workflow Compatibility`
- `Preview & Validation`

Runtime settings that previously lived in client-only state now live in `definition.runtime`.

## Default Draft

New statement templates now start from a blank starter DSL with a single `<Page>`, wrapped in a structured definition. The richer sample template remains available for DSL fixtures and reference data.

## Extension Rules

When adding a new tag or attribute:

1. update the AST/tag types in `dsl/types.ts` if needed
2. update parser tag recognition
3. update validator known tags and required attrs
4. update manifest output
5. update renderer behavior
6. update samples if the feature is user-facing
7. keep this document and `docs/TEMPLATE.md` aligned with public behavior

## References

- `components/template/editor/dsl/types.ts`
- `components/template/editor/dsl/tokenizer.ts`
- `components/template/editor/dsl/parser.ts`
- `components/template/editor/dsl/lezer/adapter.ts`
- `components/template/editor/dsl/validator.ts`
- `components/template/editor/dsl/manifest.ts`
- `components/template/editor/dsl/evaluate.ts`
- `components/template/editor/renderer/AstRenderer.tsx`
- `components/template/editor/editor/CodeMirrorDslEditor.tsx`
- `components/template/editor/editor/pdf-export.ts`
- `components/template/editor/TemplateEditor.tsx`
