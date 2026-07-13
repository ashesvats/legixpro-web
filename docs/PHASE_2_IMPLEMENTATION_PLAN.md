# Phase 2 Implementation Plan

This document turns the Phase 2 demo gaps into an implementation-ready plan. It is written for an engineer who has not been part of the investigation and needs the product decisions, recommended scope, open risks, and likely code touchpoints in one place.

Source documents to read before implementation:

- `docs/CONTENT_INDEX.md`
- `docs/DEMO_PLAN.md`
- `docs/TRANSACTIONS.md`
- `docs/WORKFLOWS.md`
- `docs/APP_CUSTOMIZATION.md`
- `docs/AUTHENTICATION.md`

## Recommended Scope

Implement Phase 2 as a practical demo/product bridge, not a full ingestion-platform rewrite.

Recommended first pass:

1. Add a narrow in-app transaction CSV importer that writes canonical `Transaction` rows.
2. Keep current/savings account type unstructured for now and represent it through template name, labels, copy, and transaction metadata.
3. Add scheduler planning or a minimal protected scheduler route only if the demo must show clock-driven execution.
4. Add focused integration tests around transaction import and workflow runtime persistence.
5. Keep live provider delivery out of demo scope.

The reason for this scope is that `docs/APP_CUSTOMIZATION.md` currently treats bank-specific CSV ingestion as FDE-owned deployment work. A generic in-app importer should therefore be framed as a canonical/demo importer unless product ownership decides to make ingestion a first-class configurable platform surface.

## 16 Product Questions And Ideal Solutions

### 1. Transaction CSV Import Scope

Question: Should transaction CSV import be productized as a generic importer, or built as a demo/canonical importer for the current sample shape?

Ideal solution: Build a canonical in-app importer for the current product schema and demo file shape. It should accept the required canonical fields and common aliases, persist extra bank-specific columns into `Transaction.metadata`, and avoid introducing a configurable mapping UI in this phase.

Implementation stance:

- Add `importTransactionsCsv` in `app/actions/transactions_actions.ts`.
- Add an upload dialog in `components/transactions/TransactionsTable.tsx`.
- Document that this importer handles canonical/demo CSVs, while deeper bank-specific transformations remain FDE-owned per `docs/APP_CUSTOMIZATION.md`.

### 2. Supported Headers And Aliases

Question: Should both camelCase and seed CSV aliases be supported?

Ideal solution: Yes. Support canonical camelCase fields and the current seed CSV aliases so the demo data can be uploaded without manual editing.

Recommended aliases:

| Canonical field | Accepted aliases |
| --- | --- |
| `customerUid` | `customerUid`, `customer_uid`, `customer_id`, `uid` |
| `transactionDate` | `transactionDate`, `transaction_date`, `date`, `posting_date` |
| `description` | `description`, `narration`, `details` |
| `referenceNumber` | `referenceNumber`, `reference_number`, `reference`, `utr`, `transaction_reference` |
| `metadata` | `metadata` |

Extra columns should be copied into metadata unless they are empty or already consumed as canonical fields.

### 3. Duplicate Import Behavior

Question: The `Transaction` table has no unique import key. Should imports always insert, or skip/update duplicates using `metadata.transactionId` when present?

Ideal solution: Use duplicate detection when a stable import identifier exists, and insert otherwise.

Recommended behavior:

- If `transaction_id` or `transactionId` is present, store it as `metadata.transactionId`.
- Before insert, look for an existing transaction with the same `customerUid` and `metadata.transactionId`.
- If found, update the existing transaction and count it as `updatedCount`.
- If no stable import identifier exists, insert a new row.

Uncertainty: Prisma JSON filtering support against SQLite should be checked during implementation. If JSON-path filtering is awkward or unsupported in the generated client, use a conservative duplicate key derived from `customerUid`, `transactionDate`, `description`, and `referenceNumber`, and document the limitation.

### 4. Import Statistics Shape

Question: Should transaction import mirror customer stats exactly, or include additional skipped buckets?

Ideal solution: Mirror customer stats for UI consistency, with transaction-specific skipped detail in errors.

Recommended return shape:

```ts
type TransactionImportStats = {
  totalRows: number;
  insertedCount: number;
  updatedCount: number;
  invalidCount: number;
  errors: string[];
};
```

Rows with missing customers, invalid dates, missing required fields, or duplicate conflicts should contribute to `invalidCount` unless they are valid updates. Keep the UI simple and show the first few row-level errors, matching the customer import pattern.

### 5. Required `referenceNumber`

Question: Is `referenceNumber` required even though Prisma allows null?

Ideal solution: For the Phase 2 importer, validate `referenceNumber` as required because the demo plan explicitly calls it out and transaction statements need traceable references.

Implementation detail:

- Keep the database nullable to avoid broad schema/migration impact.
- Treat missing references as import-row validation errors in `importTransactionsCsv`.
- If product later wants reference-less cash transactions, relax the importer without changing the table.

### 6. Date Format Support

Question: Is `YYYY-MM-DD` enough, or do broader formats need support?

Ideal solution: Accept `YYYY-MM-DD` and ISO datetime in the first implementation. Reject ambiguous locale formats such as `01/02/2026` until a bank-specific importer or mapping configuration exists.

Reasoning:

- The current sample transaction CSV uses `YYYY-MM-DD`.
- Ambiguous date parsing can silently corrupt statement periods.
- FDE-owned importers can handle bank-specific date formats outside the shared product importer.

### 7. Metadata Handling

Question: Should all extra CSV columns be preserved under `Transaction.metadata`?

Ideal solution: Yes. Preserve extra non-empty columns as metadata, using normalized camelCase keys where obvious.

Recommended metadata for the current sample CSV:

- `transactionId`
- `accountNumber`
- `transactionType`
- `deposit`
- `withdrawal`
- `balance`
- `channel`

Also accept a `metadata` column containing a JSON object. If both explicit extra columns and `metadata` are present, merge them, with explicit extra columns taking precedence so visible CSV cells win over packed JSON.

### 8. Import Permission

Question: Should import use existing `transactions:create`, or should a new `transactions:import` permission be added?

Ideal solution: Use existing `transactions:create` for Phase 2.

Reasoning:

- `ACCESS_POLICIES.actions.transactionsWrite` already gates transaction mutations with `transactions:create`.
- Adding a new permission requires seed/catalog updates and role decisions.
- If product later separates manual create from bulk import, add `transactions:import` in an auth/RBAC-focused change and update `docs/AUTHENTICATION.md`.

### 9. Current/Savings Account Type Scope

Question: Should current/savings account type be structured now?

Ideal solution: Defer structured account type. Keep it represented through template name, labels, copy, and metadata in this phase.

Reasoning:

- The demo can be truthful with the current representation.
- A structured account type has broad blast radius across field catalogue, CSV ingestion, template data contracts, filters, UI, and possibly statement runtime.
- Phase 2 should prioritize transaction import and workflow runtime confidence.

### 10. If Structured Account Type Is Required

Question: If structured account type is needed now, where should it live?

Ideal solution if required: Start with `Transaction.metadata.accountType` or `Customer.metadata.accountType`, not a Prisma enum.

Recommended staged path:

1. Store `accountType` in metadata from CSV ingestion.
2. Add it to `config/template-fields.ts` only if templates need to render it directly.
3. Add saved-filter support only after a real user workflow requires filtering by account type.
4. Promote to a Prisma field or enum only when account type becomes a stable cross-bank domain concept.

Uncertainty: Product needs to decide whether account type describes the customer relationship, the account, the transaction account, or the statement template audience. That domain choice should come before schema work.

### 11. Scheduled Execution Scope

Question: Should Phase 2 implement actual scheduler execution or only plan it?

Ideal solution: Implement only if the demo needs a real clock-triggered run. Otherwise, document the design and continue using manual `Test Run`.

If implemented, use a minimal route:

- `POST /api/workflows/scheduler`
- Scan published workflows with `definition.trigger.type = "schedule"`.
- Validate each workflow with the same run-time validation path used by `runWorkflowDryRun`.
- Call `executeWorkflowRun`.
- Return run counts and per-workflow statuses.

Avoid building a persistent worker subsystem in this pass unless deployment requirements are clear.

### 12. Scheduled Run Mode

Question: Should scheduled runs execute as `DRY` or `LIVE` while provider mode is still dummy?

Ideal solution: For demo-safe automation, scheduled runs should use `DRY`, `isTestRun = true`, and `providerMode = DUMMY`.

Reasoning:

- `DeliveryProviderMode` currently only has `DUMMY`.
- Reports and demo copy are already built around accepted/skipped/failed dummy outcomes.
- Calling the same runtime in dry mode proves automation without claiming real delivery.

Future live scheduling should be a separate provider-delivery project.

### 13. Scheduler Authentication

Question: Should the scheduler route use a secret header/env var?

Ideal solution: Yes. Use a secret-header protected route suitable for Vercel Cron, external cron, or a controlled internal caller.

Recommended contract:

- Environment variable: `WORKFLOW_SCHEDULER_SECRET`
- Request header: `Authorization: Bearer <secret>` or `x-workflow-scheduler-secret`
- Return `401` when missing or invalid.

The route should not rely on browser session cookies because cron callers will not have a user session.

Open implementation detail: `executeWorkflowRun` currently requires an `AuthSession`. Either provide a dedicated system session shape, or refactor the runtime to accept a narrower actor object for generated-file attribution. Prefer the narrow actor refactor only if the scheduler is in scope.

### 14. Scheduler Persistence And Duplicate Prevention

Question: Is recent-run-history dedupe acceptable, or should schema fields like `lastScheduledRunAt` and `nextRunAt` be added?

Ideal solution for first pass: Avoid schema changes and use conservative run-history dedupe.

Recommended minimal behavior:

- For each published scheduled workflow, compute whether it is due.
- Before executing, check whether a scheduled run for the same workflow and schedule window already exists.
- Skip duplicates and report them in the scheduler response.

Uncertainty: Cron due calculation needs a proven parser. The project does not currently include a cron parsing dependency. If scheduler execution is implemented, add a small well-maintained cron parser dependency only after confirming it works with Next 16 and the deployment target.

Longer-term ideal:

- Add persisted scheduler state such as `lastScheduledRunAt`, `nextRunAt`, and `lastSchedulerError`.
- Store scheduler events separately from workflow business runs.
- Add admin UI visibility for automation health.

### 15. Test Strategy

Question: Should Phase 2 use existing `tsx + node:assert` style, or introduce a formal test runner?

Ideal solution: Use the existing lightweight `tsx + node:assert` style for this phase.

Recommended tests:

- Transaction import normalizes aliases and inserts valid rows.
- Transaction import rejects rows with missing customer UID, invalid date, missing description, missing reference, or missing customer.
- Transaction import preserves extra columns in metadata.
- Workflow runtime test confirms statement generation creates `WorkflowRun`, `WorkflowRunStep`, `GeneratedArtifact`, `EmailLog`, and `SmsLog` rows.
- Workflow report aggregation test confirms accepted/skipped/failed counts match persisted logs.

If tests become numerous or need database isolation fixtures, introduce a formal runner in a separate test-infrastructure change.

### 16. Live Provider Delivery Scope

Question: Does live provider delivery belong in the demo scope?

Ideal solution: No. Keep live provider delivery out of Phase 2 demo scope.

Reasoning:

- Current runtime intentionally uses dummy provider logging.
- The database shape can support future live delivery, but provider credentials, retries, webhooks, status reconciliation, suppression rules, and compliance logging are separate product surfaces.
- Demo risk is much lower when all delivery remains dry/test and auditable.

Recommended documentation language:

- "Accepted" means the dummy provider accepted the message for audit purposes.
- No real email, SMS, or WhatsApp provider is called.
- Live delivery is a future provider integration layer on top of the existing run-history and delivery-log tables.

## Suggested Implementation Sequence

### Milestone 1: Transaction Import

Files likely touched:

- `app/actions/transactions_actions.ts`
- `components/transactions/TransactionsTable.tsx`
- `docs/TRANSACTIONS.md`
- `docs/DEMO_PLAN.md`

Work:

1. Add `TransactionImportStats` type.
2. Add input schema for rows with a `max(5000)` limit, matching customer import.
3. Add header normalization helpers, reusing the customer import style.
4. Normalize rows into canonical transaction fields plus metadata.
5. Validate required fields and referenced customers.
6. Insert or update rows according to duplicate behavior.
7. Revalidate `/transactions`.
8. Add an import dialog and summary card to the transactions table.
9. Update documentation and demo plan status.

### Milestone 2: Tests For Import

Files likely touched:

- A new focused test file near the transaction action or under a small test location chosen by repo convention.
- `package.json` only if a new script is needed.

Work:

1. Test alias parsing.
2. Test missing customer rejection.
3. Test metadata preservation.
4. Test duplicate update behavior if implemented.

### Milestone 3: Scheduler Design Or Minimal Route

Only implement this milestone if clock-driven execution is required.

Files likely touched:

- `app/api/workflows/scheduler/route.ts`
- `lib/workflows/runtime.ts`
- `app/actions/workflow_actions.ts` or a shared workflow validation helper
- `docs/WORKFLOWS.md`
- `docs/DEMO_PLAN.md`

Work:

1. Extract shared run validation so editor dry-run and scheduler route use the same checks.
2. Add secret-header authentication.
3. Find due published schedule workflows.
4. Execute in `DRY` mode with `isTestRun = true`.
5. Add duplicate-window guard.
6. Return summary JSON.

### Milestone 4: Workflow Runtime Integration Tests

Files likely touched:

- Runtime-focused test file.
- Seed or fixture helpers if needed.

Work:

1. Create or reuse a small fixture with one published statement template, customer, transaction, email template, SMS template, and workflow.
2. Execute runtime in dry mode.
3. Assert persisted run, steps, generated artifacts, dummy delivery logs, and report totals.

### Milestone 5: Account Type Decision Follow-Up

Do not implement structured account type unless product confirms it is required.

If required later, write a separate design doc covering:

- domain owner of account type
- metadata versus schema field
- field catalogue changes
- template contract changes
- CSV ingestion changes
- filter/UI changes
- migration strategy

## Documentation Updates Required

When Milestone 1 ships:

- Update `docs/TRANSACTIONS.md` with CSV import behavior, accepted headers, validation rules, and import stats.
- Update `docs/DEMO_PLAN.md` to mark transaction CSV upload as ready.
- Keep `docs/APP_CUSTOMIZATION.md` accurate by clarifying the difference between canonical in-app import and bank-specific ingestion.

When scheduler ships:

- Update `docs/WORKFLOWS.md` with scheduler route behavior, auth, mode, duplicate protection, and limits.
- Update `docs/DEMO_PLAN.md` so scheduling is no longer described as metadata-only.

When live providers remain out of scope:

- Keep demo language explicit that delivery is dummy/test mode.
- Do not rename `accepted` to imply external provider delivery.

## Non-Goals For This Phase

- Configurable CSV column mapping UI.
- New transaction schema fields for every bank-specific CSV column.
- New account model or account-type enum.
- Real email/SMS/WhatsApp provider calls.
- Retry queues, provider webhooks, bounce handling, or delivery reconciliation.
- A long-running worker process.
- A new test framework unless test coverage demands it.

## Implementation Readiness Summary

The safest Phase 2 build is:

1. Productize enough transaction CSV import for the demo and canonical schema.
2. Preserve richer transaction data in metadata.
3. Keep account type unstructured.
4. Keep delivery dummy/test.
5. Add focused tests that prove import, generation, audit logging, and reports work end to end.

