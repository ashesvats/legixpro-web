# Template Editor Implementation Guide

This document is the working handbook for anyone changing the Template Editor, Template DSL, parser, AST, validator, renderer, or PDF export.

Read this before adding new DSL tags, attributes, AST nodes, formatters, validation rules, storage behavior, or render behavior.

## Current Entry Points

- Route: `app/template/page.tsx`
- Public feature export: `components/template/editor/index.ts`
- Root client UI: `components/template/editor/TemplateEditor.tsx`
- Default DSL and sample data: `components/template/editor/samples.ts`
- User-facing overview: `docs/template-editor.md`

The implementation is intentionally split into three layers:

- `dsl/`: source text to typed AST plus diagnostics and safe data resolution.
- `renderer/`: typed AST to React preview pages.
- `editor/`: UI state, persistence, and PDF export helpers.

Keep these boundaries intact. Parser and renderer code should not depend on localStorage or editor UI state.

## Data Flow

The editor pipeline is:

1. User edits DSL source or sample JSON in `TemplateEditor.tsx`.
2. `buildPipeline()` parses sample JSON with `parseJsonData()`.
3. `parseDsl(source)` tokenizes and parses DSL into `DslAst`.
4. `validateAst(ast, data)` returns diagnostics with line and column metadata.
5. If there are no parser or validation errors, `lastGoodAst` is updated.
6. `AstRenderer` renders the current AST, or the last good AST when the current source has errors.
7. PDF export captures the rendered preview only, not the editor chrome.

Important behavior:

- The parser returns an AST even when diagnostics exist.
- The preview stays usable by falling back to `lastGoodAst` when the current source has errors.
- Expressions are resolved with path traversal only. Do not add `eval`, `Function`, or arbitrary JavaScript execution.

## DSL Syntax

The DSL is HTML-like:

```html
<Page id="statement-page-1" size="A4">
  <Section title="Customer Information">
    <Field label="Customer Name" path="customer.name" />
    <Text>{{statement_period}}</Text>
  </Section>
</Page>
```

Supported source constructs:

- Opening tags: `<Section>`
- Closing tags: `</Section>`
- Self-closing tags: `<Field label="Name" path="customer.name" />`
- Text nodes: plain text between tags
- Interpolations: `{{globals.bank_name}}`
- Formatter pipes in text interpolation: `{{summary.closing_balance|currency}}`

Attribute values may be double quoted, single quoted, or bare. Boolean attributes are represented as `true`.

## AST Contracts

The canonical AST types live in `components/template/editor/dsl/types.ts`.

Core node shape:

```ts
type DslNode = {
  type: DslNodeType;
  loc: SourceLocation;
  attrs: Record<string, string | true>;
  children: Array<DslNode | DslTextNode | DslInterpolationNode>;
};
```

Root shape:

```ts
type DslAst = DslNode & {
  type: "Root";
};
```

Every AST node carries `loc` metadata:

- `line`: 1-based line number
- `column`: 1-based column number
- `offset`: 0-based source offset

Diagnostics use the same line and column model:

```ts
type Diagnostic = {
  severity: "error" | "warning";
  message: string;
  line: number;
  column: number;
};
```

## Tokenizer

File: `components/template/editor/dsl/tokenizer.ts`

Responsibilities:

- Scan source deterministically from left to right.
- Emit `DslToken[]`.
- Preserve source location for tags, text, and interpolations.
- Parse tag attributes into `Record<string, string | true>`.
- Report lexical diagnostics such as unclosed tags and unclosed interpolations.

Token types:

- `tag-open`
- `tag-close`
- `tag-self-close`
- `text`
- `interpolation`

Tokenizer rules to preserve:

- Do not normalize whitespace in text tokens during tokenization.
- Do not validate tag names here beyond basic tag parsing.
- Do not resolve data paths here.
- Do not introduce browser or React dependencies.

## Parser

File: `components/template/editor/dsl/parser.ts`

Responsibilities:

- Convert tokens to `DslAst`.
- Maintain a stack of open tags.
- Attach text and interpolation nodes to the current open node.
- Report structural diagnostics:
  - unexpected closing tags
  - mismatched closing tags
  - missing closing tags

Unknown tags are allowed through the parser as AST nodes so the validator can report them with normal diagnostics.

Parser rules to preserve:

- Parser output should be deterministic for the same source.
- Parser should return an AST even when recoverable diagnostics exist.
- Parser should not know about runtime sample data.
- Parser should not render anything.

## Validator

File: `components/template/editor/dsl/validator.ts`

Responsibilities:

- Validate semantic DSL constraints after parsing.
- Return normalized `Diagnostic[]`.

Current validation includes:

- unknown tags
- missing required attributes
- invalid child nesting for `Globals` and `Table`
- duplicate `Globals` variable names
- unresolved statically checkable data paths
- missing top-level `Page`

Important details:

- `Table > Column` paths are validated against the first item of the table source array.
- URL-like and data URL values are skipped for path validation.
- Mustache-containing values are skipped for static path validation.

When adding validation, prefer diagnostics over thrown errors unless the code cannot continue safely.

## Expression Evaluation

File: `components/template/editor/dsl/evaluate.ts`

Supported expression behavior:

- Dot path traversal: `customer.name`
- Array index traversal: `transactions.0.balance`
- Local variables for `Each`: `item.description`, `index`
- Formatter pipe: `summary.closing_balance|currency`

Current formatters:

- `currency`
- `date`
- `number`
- `text`

Missing values render as `-`.

Security rule:

- Keep expression evaluation declarative. Do not introduce arbitrary JavaScript evaluation.

## Renderer

File: `components/template/editor/renderer/AstRenderer.tsx`

Responsibilities:

- Render one A4 preview page per top-level `<Page>`.
- Map DSL nodes to semantic React markup.
- Resolve paths and format values at runtime.
- Render runtime control nodes such as `If`, `Each`, and `Table`.

Current renderer behavior:

- `Globals` and `Var` are metadata-only and render nothing.
- `Page` maps to an A4-sized `<article data-template-page>`.
- `Header` and `Footer` map to semantic page regions.
- `Section` may render a title.
- `Row`, `Column`, and `Grid` provide layout.
- `Field` renders label/value pairs.
- `SummaryItem` renders summary rows and supports `emphasize="true"`.
- `Table` renders rows from an array source and reads child `Column` nodes.
- `If` renders children when its `test` path is truthy.
- `Each` renders children once per array item with local variables.
- `QR` currently renders a deterministic placeholder grid, not a real QR encoding.
- `Image` uses a normal `<img>` because templates may reference data URLs or backend-hosted logos not configured for `next/image`.

Renderer rules to preserve:

- Do not mutate the AST.
- Do not read localStorage.
- Do not parse DSL source.
- Keep data access through `resolvePath()` and `formatValue()`.
- Keep unknown renderer fallback conservative.

## Editor UI

File: `components/template/editor/TemplateEditor.tsx`

Responsibilities:

- Own client-side editor state.
- Debounce parse and validate work.
- Track `lastGoodAst`.
- Render code, sample data, diagnostics, preview, and top actions.
- Call persistence and PDF export helpers.

State to know:

- `draft.source`: DSL source text.
- `draft.dataSource`: sample JSON source text.
- `pipeline.ast`: latest parsed AST.
- `pipeline.diagnostics`: parser and validator diagnostics.
- `pipeline.dataDiagnostics`: sample JSON diagnostics.
- `lastGoodAst`: preview fallback when source is invalid.

Avoid pushing parser, validator, or renderer logic into `TemplateEditor.tsx`. Keep this component as orchestration and UI glue.

## Persistence

Templates are now persisted in Prisma through `app/actions/template_actions.ts`.

Current behavior:

- Template metadata and draft content are stored in the `Template` table.
- The editor route is dynamic: `/template/[id]/edit?v={version}`.
- `updateTemplateDraft` saves source/data, increments version, and resets workflow state to `DRAFT`.
- Workflow transitions are explicit:
  - `requestTemplateApproval`: `DRAFT` -> `PENDING_APPROVAL`
  - `approveTemplate`: `PENDING_APPROVAL` -> `PUBLISHED`

Parser, validator, renderer, and AST contracts remain unchanged.

## PDF Export

Files:

- `components/template/editor/TemplateEditor.tsx`
- `components/template/editor/editor/pdf-export.ts`
- `components/template/editor/types/html2pdf.d.ts`

PDF export uses `html2pdf.js`, which internally uses `html2canvas`.

Important constraint:

- `html2canvas` does not reliably parse modern CSS color functions such as `oklch()` or `lab()`.

The export code avoids that by:

- cloning only the preview node
- copying a safe subset of computed styles inline
- replacing unsupported color functions with legacy RGB fallbacks
- stripping stylesheets from the cloned capture document
- exporting from the sanitized clone

If PDF output changes, verify both:

- visible preview still renders correctly
- PDF export does not capture editor chrome and does not hit unsupported color parsing

## Adding A New DSL Tag

Use this checklist every time.

1. Add the tag name to `DslNodeType` in `dsl/types.ts`.
2. Add the tag name to `nodeTypes` in `dsl/parser.ts`.
3. Add the tag name to `knownTags` in `dsl/validator.ts`.
4. Add required attributes to `requiredAttrs` if needed.
5. Add nesting rules to `childRules` if needed.
6. Add path validation behavior if the tag has path-like attributes.
7. Add render behavior in `renderer/AstRenderer.tsx`.
8. Add an example to `samples.ts` if the tag is user-facing.
9. Add or update assertion coverage in `dsl/test-utils.ts`.
10. Update `docs/template-editor.md` and this guide if the tag changes public behavior.
11. Run `npm run lint` and `npx tsc --noEmit`.

Example: adding `<Badge label="Status" path="customer.status" />`

- Add `"Badge"` to `DslNodeType`, parser `nodeTypes`, and validator `knownTags`.
- Add `Badge: ["label", "path"]` to `requiredAttrs`.
- Render it in `NodeRenderer`.
- Ensure `path` validation works with existing path validation.

## Adding A New Attribute

Use this checklist.

1. Decide if it is structural, visual, data-bound, or runtime behavior.
2. If required, add it to `requiredAttrs`.
3. If it references data, include it in validator path checks.
4. Read it through the local `attr(node, "name")` helper in the renderer.
5. Keep values declarative. Avoid raw JavaScript snippets in attributes.
6. Add a sample if users are expected to write it.

## Adding A New Formatter

Use this checklist.

1. Add handling in `formatValue()` in `dsl/evaluate.ts`.
2. Keep null and undefined behavior as `-`.
3. Return strings only.
4. Avoid locale assumptions unless the product explicitly needs them.
5. Add a sample expression or field using the formatter.

Example:

```html
<Field label="Interest Rate" path="summary.interest_rate" format="percent" />
```

## Adding Validation Rules

Good validation rules are:

- deterministic
- source-location aware
- expressed as diagnostics
- independent of React rendering

Prefer:

```ts
pushDiagnostic(diagnostics, node, "Readable message");
```

Avoid:

- throwing for normal authoring mistakes
- validating renderer-specific class names in the parser
- requiring data that is not available in sample JSON

## Adding Tests

Current lightweight assertions live in `components/template/editor/dsl/test-utils.ts`.

Until a formal test runner is added, keep test utilities small and direct:

- valid sample parses and validates
- malformed tags report structural diagnostics
- new tags validate required attributes
- new formatters return expected display strings
- table column paths validate against row data

When a test runner is added, migrate these assertions without changing parser and validator contracts.

## Design Constraints

Keep these constraints unless the product direction explicitly changes:

- Code-first editor, not drag-and-drop.
- AST is the contract between parser, validator, and renderer.
- Runtime rendering must not execute arbitrary JavaScript.
- Local storage is temporary and replaceable.
- A4 preview should remain one `<Page>` to one rendered page.
- PDF export should capture preview pages only.
- Parser and validator should run in the browser without server dependencies.

## Common Failure Modes

Unsupported color function during PDF export:

- Cause: `html2canvas` sees `lab()`, `lch()`, `oklab()`, `oklch()`, or `color-mix()`.
- Fix area: `editor/pdf-export.ts` and the `html2canvas.onclone` option in `TemplateEditor.tsx`.

False unresolved paths in tables:

- Cause: validating `Table > Column path` against root data instead of a row item.
- Fix area: `getValidationData()` in `dsl/validator.ts`.

Preview disappears while typing malformed DSL:

- Cause: `lastGoodAst` was overwritten by an invalid AST.
- Fix area: `TemplateEditor.tsx`, where `lastGoodAst` should update only when diagnostics are error-free.

New tag parses but shows unknown-tag diagnostics:

- Cause: added to parser types but not validator `knownTags`.
- Fix area: `dsl/validator.ts`.

New tag validates but renders nothing:

- Cause: missing render branch in `NodeRenderer`.
- Fix area: `renderer/AstRenderer.tsx`.

## Required Verification

After changing DSL, AST, validation, renderer, persistence, or PDF export:

```bash
npm run lint
npx tsc --noEmit
npm run dev
```

Then verify `/template` manually:

- valid sample DSL renders header, customer information, transaction table, and summary
- malformed DSL updates diagnostics with line and column references
- Save and reload restores local draft
- Reset restores bundled sample
- PDF export downloads without unsupported color errors
- mobile and desktop layouts load without overlap
