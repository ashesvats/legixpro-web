# Template Authoring Reference

This document is the high-level reference for writing and updating statement templates. It is intended for engineers and AI agents generating template DSL, not for changing parser or editor internals.

For implementation details of parsing, AST contracts, diagnostics, renderer behavior, and editor integration, see `docs/TEMPLATE_EDITOR.md`.

For the upcoming refactor that expands statement templates into layout, explicit data contract, audience mapping, and workflow-ready metadata, see `docs/STATEMENT_TEMPLATE_EDITOR_REFACTOR.md`.

## Purpose

Templates define the printable statement layout and how statement data is rendered into that layout.

A template consists of:

- metadata stored in the `Template` record
- structured editor state stored in `definition`
- compatibility DSL stored in `source`
- preview sample JSON stored in `dataSource`

The editor now persists a richer statement-template definition with these top-level sections:

- `presentation`
- `dataContract`
- `audienceScope`
- `runtime`
- `preview`

The runtime render contract remains intentionally minimal:

```json
{
  "customer": {},
  "transactions": []
}
```

Statement templates bind directly to the canonical `Customer` and `Transaction` rows exposed through `config/template-fields.ts`. There is no per-template data source configuration. Bank-specific CSV ingestion is the responsibility of the Forward Deployed Engineer; see `docs/APP_CUSTOMIZATION.md`.

The current system is code-first. Templates are written in the LedgixPro HTML-like DSL and previewed through the template editor.

Workflow ownership is intentionally separate from template ownership:

- statement templates own layout, detected field contracts, saved audience filter references, and runtime PDF/output configuration
- workflows own schedule, statement-period strategy, node orchestration, run mode, and execution history

## Template Schema Reference

Use this as the minimum database shape to understand template behavior. Do not treat this as the full Prisma model reference.

| Field | Meaning |
| --- | --- |
| `id` | Stable template identifier |
| `name` | Template display name |
| `labels` | JSON array of searchable labels/tags used to classify templates |
| `definition` | Structured statement-template definition used by the refactored editor |
| `source` | Compatibility DSL mirror of `definition.presentation.dsl` |
| `dataSource` | Compatibility preview JSON mirror of `definition.preview.sampleData` |
| `status` | Template lifecycle state: `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `ARCHIVED` |
| `version` | Monotonic version number |
| `approvalRequestedAt` | Set when a draft is submitted for approval |
| `approvedAt` | Set when a pending template is approved |
| `publishedAt` | Set when a template is published |
| `createdByUserId` | Original author |
| `updatedByUserId` | Last editor or approver |
| `createdAt` | Record creation timestamp |
| `updatedAt` | Last update timestamp |

Source of truth: `prisma/schema.prisma`, `app/actions/template_actions.ts`.

## Template Features

### Customer and Transaction Field Catalogue

Statement templates use the strict field catalogue declared in `config/template-fields.ts`. Two arrays drive everything the editor and validator expose:

- `customerFields` — fields available under `customer.*`
- `transactionFields` — fields available under `transactions.0.*`

Inside `<Table source="transactions">` columns and `<Each source="transactions">` blocks, transaction rows are also exposed as row-local fields such as `transactionDate`, `description`, and `referenceNumber`.

The same file exports `buildSampleStatementData()`, used to seed `definition.preview.sampleData` for every new statement template. Updating the catalogue is the only supported way to add, rename, or remove a customer/transaction variable across the platform.

Bank-specific CSV ingestion (column variants, date formats, file layouts) is owned by the Forward Deployed Engineer per deployment and lives outside the template editor. See `docs/APP_CUSTOMIZATION.md`.

### Statement Template Creation

`/statement-template/create` collects only the template name and labels. The action `createTemplate` writes a `DRAFT v1` template using the blank DSL skeleton, the default structured statement definition, and `buildSampleStatementData()` as the preview sample data, then redirects to the editor.

### Versions

- New templates start at version `1` in `DRAFT`.
- Saving a changed draft increments `version` by `1`.
- Saving resets approval markers and returns the template to `DRAFT`.
- The editor presents the current version and, when the current version is not a draft, a `next draft` slot for the next editable revision.

Practical rule: if you are generating template changes, assume every successful save produces a new draft version.

### Approval Lifecycle

Current template states:

- `draft`
- `pending_approval`
- `published`
- `archived`

Current transitions:

1. `createTemplate` creates `DRAFT v1` from name, labels, the blank DSL skeleton, and the sample data produced by `buildSampleStatementData()`.
2. `updateTemplateDraft` saves the structured `definition`, mirrors `presentation.dsl` into `source`, mirrors preview sample JSON into `dataSource`, increments version, and keeps the template in `DRAFT`.
3. `requestTemplateApproval` moves `DRAFT` to `PENDING_APPROVAL` and sets `approvalRequestedAt`.
4. `approveTemplate` moves `PENDING_APPROVAL` to `PUBLISHED` and sets both `approvedAt` and `publishedAt`.

Current guardrails:

- only valid templates can be saved
- only drafts can be submitted for approval
- only pending templates can be published
- unchanged published content cannot create a new draft automatically

## Template Stack

Template-specific stack in the current implementation:

- `TypeScript` for DSL, AST, renderer, and action contracts
- `Prisma` with `SQLite` persistence for template records
- `Zod` for action payload validation
- `CodeMirror 6` for the DSL editor UI
- `Lezer` for the alternate parsing engine and syntax tree support
- legacy custom tokenizer/parser for the default parser path
- `html2pdf.js` for PDF export of rendered preview pages
- `Tailwind CSS` and `shadcn/ui` for editor UI and preview styling

## Structured Editor Sections

The current editor is organized into these first-class tabs:

- `Layout` — DSL authoring, insert menus, variable pickers, preview, and component inspector
- `Data Contract` — auto-detected customer and transaction fields, optional advanced required-field overrides, transaction usage rules, and the statement-period-required runtime contract
- `Audience` — saved customer and transaction filter references only
- `Runtime` — password template, storage folder template, PDF profile, required inputs, and artifact declarations
- `Preview & Validation` — sample statement period, sample preview JSON, and grouped validation results

## Authoring Rules

- Always produce at least one top-level `<Page>`.
- Keep expressions declarative. Use path traversal only.
- Use sample JSON that matches all referenced paths.
- Do not assume arbitrary JavaScript execution inside templates.
- Prefer existing tags and attributes before proposing new DSL constructs.
- Keep template output preview-safe: templates are rendered as React markup and exported from the preview.

## Supported Tags And Attributes

This list reflects the current capability manifest and validator rules.

| Tag | Required attrs | Optional attrs | Notes |
| --- | --- | --- | --- |
| `Page` | `id` | `size`, `margin` | Root printable page |
| `Header` | none | none | Semantic page header |
| `Footer` | none | none | Semantic page footer |
| `Section` | none | `title`, `align` | Optional titled content block |
| `Row` | none | `justify`, `align`, `gap` | Horizontal layout |
| `Column` | none | `header`, `path`, `format`, `width`, `align`, `gap` | Used for layout and table columns |
| `Grid` | none | `cols`, `gap` | Grid layout container |
| `Divider` | none | none | Horizontal divider |
| `Text` | none | `style` | Inline interpolation supported in text children |
| `Image` | `src` | `alt`, `width`, `height` | Supports normal URLs and data URLs |
| `QR` | `value` | none | Uses a placeholder renderer today |
| `Field` | `label`, `path` | `format` | Label/value row |
| `SummaryItem` | `label`, `path` | `format`, `emphasize` | Summary value row |
| `Table` | `source` | none | May only contain `Column` children |
| `If` | `test` | none | Renders children when path resolves truthy |
| `Each` | `source` | none | Repeats children for array items |

### Nesting Constraints

- `Table` may only contain `Column`.

### Data-Bound Attributes

The validator treats these as path-like attributes:

- `path`
- `source`
- `test`
- `value`

Static path validation is skipped for:

- values containing `{{...}}`
- URL-like values starting with `http`
- data URLs starting with `data:`

## Supported Expressions And Formatters

Supported expression behavior:

- dot-path traversal such as `customer.fullName`
- array indexing such as `transactions.0.referenceNumber`
- row-local transaction fields such as `description` inside transaction tables and loops
- formatter pipes such as `transactions.0.referenceNumber|text`

Current formatters:

- `currency`
- `date`
- `number`
- `text`

Missing values render as `-`.

## Template Authoring Checklist

1. Start with `<Page id="...">`.
2. Keep referenced sample data paths valid.
3. Use `Table` only with `Column` children.
4. Use `format` only when the target value should be displayed as `currency`, `date`, `number`, or raw `text`.
5. Submit for approval only after the template validates with no errors.

## References

- `docs/TEMPLATE_EDITOR.md`
- `components/template/editor/dsl/manifest.ts`
- `components/template/editor/dsl/validator.ts`
- `components/template/editor/dsl/evaluate.ts`
- `components/template/editor/samples.ts`
- `app/actions/template_actions.ts`
