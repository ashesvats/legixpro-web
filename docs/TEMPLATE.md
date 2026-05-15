# Template Authoring Reference

This document is the high-level reference for writing and updating statement templates. It is intended for engineers and AI agents generating template DSL, not for changing parser or editor internals.

For implementation details of parsing, AST contracts, diagnostics, renderer behavior, and editor integration, see `docs/TEMPLATE_EDITOR.md`.

## Purpose

Templates define the printable statement layout and how statement data is rendered into that layout.

A template consists of:

- metadata stored in the `Template` record
- DSL source stored in `source`
- sample JSON stored in `dataSource`
- a linked `DataSourceConfiguration` record for statement templates created through the dedicated create flow

The current system is code-first. Templates are written in the LedgixPro HTML-like DSL and previewed through the template editor.

## Template Schema Reference

Use this as the minimum database shape to understand template behavior. Do not treat this as the full Prisma model reference.

| Field | Meaning |
| --- | --- |
| `id` | Stable template identifier |
| `name` | Template display name |
| `labels` | JSON array of searchable labels/tags used to classify templates |
| `source` | Template DSL source |
| `dataSource` | Sample JSON used for preview and validation |
| `dataSourceConfigurationId` | Optional one-to-one link to the validated datasource configuration record used when the statement template was created |
| `status` | Workflow state: `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `ARCHIVED` |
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

### Data Source Configuration

Statement template creation starts at `/statement-template/create`. The user must enter a name, labels, and a valid data source configuration before a draft template can be created. The create action validates the source files and key mapping, creates the linked `DataSourceConfiguration` record, and creates the draft template in one transaction.

The template editor includes a guided Data Sources tab for configuring CSV-backed template inputs. The configuration is saved in the related `DataSourceConfiguration` record during statement-template creation and remains embedded inside the template `dataSource` JSON under the reserved `__dataSourceConfiguration` key so existing preview sample data remains available to the DSL validator and renderer.

Current datasource UI supports:

- source type selection with CSV active first, and text/API reserved for later
- master dataset CSV configuration
- transaction dataset CSV configuration
- managed-storage CSV selection before dynamic path configuration so headers can be detected from a real catalog file
- selected managed file ids for master and transaction files so backend execution can fetch the same current files used during validation
- CSV delimiter, text qualifier, and escape character configuration
- static or dynamic file path templates built from automatically detected date-pattern segments
- dynamic date placeholders such as `{YYYY-MM-DD}` and `{MM-DD}` that preserve the current selected path value in the UI
- resolved path preview based on the selected file's current segment values
- resolved catalog path validation through the files module
- master primary key to transaction foreign key mapping
- review and save through the template draft workflow

The UI reads CSV headers from the selected managed storage file, then validates the resolved logical catalog path with the files module before allowing the configuration to save. Runtime execution should reuse the saved source type, CSV options, path template, dynamic parameters, and key mapping when backend execution is added.

### Versions

- New templates start at version `1` in `DRAFT`.
- Saving a changed draft increments `version` by `1`.
- Saving resets workflow markers and returns the template to `DRAFT`.
- The editor presents the current version and, when the current version is not a draft, a `next draft` slot for the next editable revision.

Practical rule: if you are generating template changes, assume every successful save produces a new draft version.

### Approval Workflow

Current workflow states:

- `draft`
- `pending_approval`
- `published`
- `archived`

Current transitions:

1. `createTemplate` validates and saves data source configuration, then creates `DRAFT v1`.
2. `updateTemplateDraft` saves source or sample-data changes, increments version, and keeps the template in `DRAFT`.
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
| `Globals` | none | none | May only contain `Var` children |
| `Var` | `name`, `type` | `default` | Global declarations only |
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

- `Globals` may only contain `Var`.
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

- dot-path traversal such as `customer.name`
- array indexing such as `transactions.0.balance`
- formatter pipes such as `summary.closing_balance|currency`
- local loop variables for `Each`, including `item` and `index`

Current formatters:

- `currency`
- `date`
- `number`
- `text`

Missing values render as `-`.

## Template Authoring Checklist

1. Start with `<Page id="...">`.
2. Use `Globals` and `Var` only for declared global values.
3. Keep referenced sample data paths valid.
4. Use `Table` only with `Column` children.
5. Use `format` only when the target value should be displayed as `currency`, `date`, `number`, or raw `text`.
6. Submit for approval only after the template validates with no errors.

## References

- `docs/TEMPLATE_EDITOR.md`
- `components/template/editor/dsl/manifest.ts`
- `components/template/editor/dsl/validator.ts`
- `components/template/editor/dsl/evaluate.ts`
- `components/template/editor/samples.ts`
- `app/actions/template_actions.ts`