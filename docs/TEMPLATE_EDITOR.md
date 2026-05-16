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

## Entry Points

- route: `app/template/page.tsx`
- editor UI: `components/template/editor/TemplateEditor.tsx`
- public feature export: `components/template/editor/index.ts`
- sample DSL and sample data: `components/template/editor/samples.ts`

## Layer Boundaries

The editor is intentionally split into three layers:

- `dsl/`: source text to tokens, AST, diagnostics, manifest, normalization, and expression helpers
- `renderer/`: AST to React preview pages
- `editor/`: UI orchestration, CodeMirror integration, version workflow wiring, and PDF export helpers

Preserve these boundaries:

- parser code must not depend on browser editor state
- renderer code must not parse source or read local persistence
- editor UI should orchestrate, not reimplement parser or renderer logic

## Pipeline

Current runtime flow:

1. `TemplateEditor.tsx` owns `draft.source` and `draft.dataSource`.
2. Sample JSON is parsed by `parseJsonData()`.
3. DSL source is parsed by `parseDsl()`.
4. `validateAst(ast, data)` adds semantic diagnostics.
5. When there are no template errors, `lastGoodAst` is updated.
6. `AstRenderer` renders the current AST or falls back to `lastGoodAst` if the current source is invalid.
7. PDF export clones the preview DOM and exports rendered pages only.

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
- invalid child rules for `Globals` and `Table`
- duplicate global variable names
- unresolved statically checkable data paths
- missing top-level `Page`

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
- local variable lookup for loop context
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
- keep `Globals` and `Var` metadata-only

Current notable behavior:

- `Image` uses `img`, not `next/image`
- `QR` is a deterministic placeholder, not a real QR encoder
- `Table` derives cells from child `Column` nodes

## Editor Integration

Primary UI owner: `components/template/editor/TemplateEditor.tsx`.

Code editor integration: `components/template/editor/editor/CodeMirrorDslEditor.tsx`.

Current editor details:

- CodeMirror 6 is the active DSL editor surface
- inline diagnostics are adapted from template diagnostics by offset
- the editor API exposes source, AST, diagnostics, syntax tree, edits, formatting, completions, and snapshot metadata
- completions and metadata are derived from the template capability manifest

PDF export helper: `components/template/editor/editor/pdf-export.ts`.

Current export behavior:

- clone the rendered preview DOM
- copy a safe subset of computed styles
- normalize unsupported CSS color functions before export

## Variables Catalog

The editor now exposes a dedicated Variables sidebar tab and an `Insert > Variables` menu with three submenus: `Template`, `Master`, and `Transactions`.

Variable sources are derived from the current DSL and the validated preview snapshot embedded in the template datasource payload.

- `Template`: collected from `<Globals><Var ... /></Globals>` entries in the current DSL source
- `Master`: collected from the validated master-field catalog in `__dataSourcePreview.validatedFields.master`
- `Transactions`: collected from the validated transaction-field catalog in `__dataSourcePreview.validatedFields.transactions`

Current insertion behavior:

- template variables insert their declared path, for example `{{globals.bank_name}}`
- master variables insert the normalized master root, for example `{{master.account_number}}`
- transaction variables insert a preview-safe indexed path, for example `{{transactions.0.amount}}`

Placeholder validation now rejects interpolations that are not one of:

- a declared template variable
- a validated `master.*` field
- a validated `transactions.*` field

Important limitation:

- transaction row fields inside `<Table>` and `<Each>` remain row-scoped. In those contexts, use the row field path such as `amount` rather than the indexed preview path.

## Default Draft

New statement templates now start from a blank starter DSL with an empty `<Globals>` block and a single `<Page>`. The richer sample template remains available for DSL fixtures and reference data.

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