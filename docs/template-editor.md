# Banking Statement DSL Editor

## Status

Implemented v1 as a code-first template editor at `components/template/editor` with a route at `/template`.

Implementation handbook: `docs/template-editor-implementation.md`.

## Architecture

The feature is split into three replaceable layers:

- `dsl/`: tokenizer, parser, AST contracts, validator, and safe expression helpers.
- `renderer/`: AST-to-React rendering for A4 preview pages and runtime constructs such as `If`, `Each`, `Table`, `Field`, and `SummaryItem`.
- `editor/`: browser UI state and temporary persistence.

Templates are persisted in Prisma (`Template` model) through server actions in `app/actions/template_actions.ts`. The editor receives the current template source/data from the dynamic route `/template/[id]/edit` and saves updates back through `updateTemplateDraft`.

## DSL v1

Supported tags:

`Globals`, `Var`, `Page`, `Header`, `Footer`, `Section`, `Row`, `Column`, `Grid`, `Divider`, `Text`, `Image`, `QR`, `Field`, `SummaryItem`, `Table`, `If`, and `Each`.

Expressions use path traversal with optional formatter pipes:

```html
<Text>{{globals.bank_name}}</Text>
<Field label="Closing Balance" path="summary.closing_balance" format="currency" />
```

Formatters currently include `currency`, `date`, `number`, and `text`. Missing values render as `-`.

## Validation

The editor returns normalized diagnostics with severity, message, line, and column. v1 validates:

- malformed or mismatched tags
- unknown tags
- missing required attributes
- invalid `Globals` and `Table` children
- duplicate global variable names
- statically checkable unresolved data paths

Parser errors keep the last known good preview visible while the diagnostics panel updates.

## UI

The `/template` page renders:

- top controls for preview refresh, PDF export, local save, and reset
- a textarea DSL editor
- a textarea sample-data JSON editor
- diagnostics with line and column references
- a live A4 preview that renders one page per `<Page>` node

PDF export uses `html2pdf.js` and captures only the rendered preview node, excluding editor chrome.

## Verification

Run:

```bash
npm run lint
npm run dev
```

Then open `/template`, edit malformed DSL to confirm diagnostics, restore the sample DSL to confirm the banking statement preview, save and reload to confirm local persistence, and export PDF to confirm page capture.
