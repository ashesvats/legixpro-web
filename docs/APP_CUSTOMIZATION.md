# App Customization (Forward Deployed Engineer Ownership)

LedgixPro is shipped per deployment by a Forward Deployed Engineer (FDE). The application is designed to be tailored quickly for each bank without large-scale code changes. This document captures the customization surface every FDE is expected to own.

## Purpose

Each bank has its own:

- master customer file shape (column names, optional fields, identifiers)
- transaction file shape and ingestion cadence
- naming, formatting, and statement-period conventions

LedgixPro intentionally keeps these concerns out of the templating runtime. Instead the platform exposes a strict in-code field catalogue and expects the FDE to maintain a bank-specific data pipeline that loads the canonical `Customer` and `Transaction` rows the platform understands.

## Field Catalogue (`config/template-fields.ts`)

`config/template-fields.ts` is the single source of truth for the Customer and Transaction variables available to:

- the statement template editor variable picker
- the DSL validator (path resolution + diagnostics)
- the preview sample data (`buildSampleStatementData`)

Each field declares `key`, `label`, `type`, `description`, and a `sample` value. Updating this file is the supported way to add, rename, or remove a Customer or Transaction column.

When the Prisma `Customer` or `Transaction` models change, update this file in the same pull request. The objects below must stay in sync with the schema:

- `customerFields` — fields exposed under `customer.*` in templates
- `transactionFields` — fields exposed under `transactions.0.*` in templates

Do not branch this file per bank. If a bank needs a derived field, expose it in the ingestion pipeline as a first-class column and add it here once.

## CSV Ingestion Ownership

The platform does not ship a configurable CSV-to-template binder. Each bank-specific CSV layout is the responsibility of the FDE:

- write the importer (script, action, or job) that ingests the bank CSV into `Customer` and `Transaction` rows
- handle date formats, encoding, code page, and column variants in that importer
- keep the importer next to the bank deployment artifacts, not inside the shared template editor

The reference importer scripts in `scripts/` are starting points; copy and adapt them per bank.

## What FDEs Must Update Per Deployment

When onboarding a new bank deployment:

1. Update `config/template-fields.ts` with any customer/transaction columns the bank requires.
2. Sync the Prisma schema (`prisma/schema.prisma`) and a migration when fields change.
3. Implement the bank-specific CSV importer that populates `Customer` and `Transaction`.
4. Ship sample CSVs and a regenerated `scripts/generate-customers-import-csv.ts` if the layout changes.
5. Update statement templates through the template editor; reference variables only by their `customer.*` / `transactions.0.*` paths.
   Inside `Table source="transactions"` and `Each source="transactions"`, use row-local transaction fields such as `description` and `referenceNumber`.

## What Stays Inside the Application

- DSL parsing, validation, rendering (`components/template/editor/*`)
- Sample data generation (`buildSampleStatementData`)
- Statement template lifecycle (`app/actions/template_actions.ts`)
- RBAC, auth, storage, files, communication channels

## Related Documentation

- `docs/TEMPLATE.md` — statement template authoring
- `docs/TEMPLATE_EDITOR.md` — editor internals
- `docs/CUSTOMER.md` and `docs/TRANSACTIONS.md` — domain models
