# Demo Plan

This document captures the demo-readiness investigation for the statement-template-to-workflow flow.

Target demo story:

1. Create a statement template for a current/savings account statement.
2. Upload customer CSV data.
3. Upload or prepare transaction CSV data.
4. Create a workflow that generates statements and records dummy email/SMS delivery.
5. Run the workflow without sending real email or SMS.
6. Review how many delivery attempts were accepted, skipped, or failed.
7. Show scheduling configuration and explain the current execution boundary.

## Investigation Method

The review was split across four smaller explorer-agent passes so each area could be checked independently:

| Area | Scope |
| --- | --- |
| Statement templates | Template creation, editor capability, current/savings account readiness, template lifecycle |
| CSV import | Customer CSV import, transaction CSV support, seed/demo data paths |
| Workflows | Creation, status/lifecycle, dry run execution, dummy delivery, reports, scheduling |
| Demo shell | Navigation, auth/RBAC, dashboard/sidebar polish, end-to-end route gaps |

## Readiness Summary

| Demo Step | Status | Notes |
| --- | --- | --- |
| Create statement template | Ready with caveat | `/statement-template/create` creates a generic statement template. Current/savings account type is represented through name, labels, and template text rather than a first-class field. |
| Publish statement template | Ready | Workflow selection requires a published statement template. Use the editor save, request approval, and approve/publish flow before workflow setup. |
| Upload customer CSV | Ready | `/customers` has browser-based CSV import with insert/update stats and label creation. |
| Upload transaction CSV | Gap | Transactions are seeded from CSV, but there is no in-app transaction CSV import action or UI today. |
| Review transaction data | Ready | `/transactions` supports browsing, searching, saved filters, and customer/date scoped transaction filters. |
| Create workflow | Ready | `/workflows` creates a draft and opens the node editor. |
| Configure statement node | Ready | Select a published statement template from the statement node inspector. |
| Configure email/SMS dummy delivery | Ready | Email and SMS nodes use existing communication templates and dummy delivery logging. New workflows include statement, email, and SMS nodes by default. |
| Run without real email/SMS | Ready | `Test Run` saves and executes the current draft with `mode = DRY`, `isTestRun = true`, and dummy provider logging. Active or inactive workflows can also use `Run now`, which executes the persisted definition immediately with `isTestRun = false` while providers are still dummy-only. Archived workflows cannot test or run. |
| Report accepted/skipped/failed | Ready | `/workflows/reports` shows filters, run summaries, and recipient-level delivery rows. "Sent" should be described as "accepted" in the current UI. |
| Schedule workflow | Partial | Cron schedule is stored and editable in workflow JSON, but no scheduler/worker currently launches workflows on a clock. Demo this as schedule configuration, then use `Run now` for immediate execution. |

## Recommended Demo Path

### 1. Pre-Demo Setup

- Ensure the demo user has permissions for customers, transactions, statement templates, communication templates, workflows, files, and reports.
- Start from `/`, `/login`, or `/dashboard`; `/` redirects to the protected dashboard.
- Prepare one customer CSV using supported customer headers:
  - `uid`
  - `first_name`
  - `last_name`
  - `full_name`
  - `email`
  - `mobile`
  - `whatsapp`
  - `source`
  - `metadata`
  - `labels`
  - opt-in columns such as `email_opted`, `mobile_opted`, and `delivery_opted`
- Use `npm run prisma:seed` when a clean demo database is acceptable. The seed loads:
  - `scripts/customers-import-data.csv`
  - `scripts/customers-transaction-data.csv`
  - `Demo Statement Recipients`
  - `Demo January 2026 Statement Transactions`
  - `Demo Current/Savings Account Statement`
  - `Demo Current/Savings Statement Email`
  - `Demo Current/Savings Statement SMS`
- Prepare one email template and one SMS template manually only when not using seeded demo templates. They should require variables produced by statement output, such as:
  - `customer.fullName`
  - `customer.email`
  - `customer.mobile`
  - `template.statement_link`
  - `template.statement_period_from`
  - `template.statement_period_to`
- Use a saved customer filter and transaction filter that produce a small, predictable recipient set.

### 2. Template Demo

1. Go to `/statement-template`.
2. Create a template named `Current Savings Account Statement`.
3. Add labels such as `demo`, `statement`, and `current-savings`.
4. In the editor, show the structured tabs:
   - `Layout`
   - `Data Contract`
   - `Audience`
   - `Runtime`
   - `Preview & Validation`
5. Use template copy and labels to convey the current/savings use case.
6. Save the template, request approval, and approve/publish it.

Demo caveat: account type is not a structured field in the statement template model. Avoid implying the platform enforces account-type-specific template behavior unless that is implemented first.

### 3. Customer Data Demo

1. Go to `/customers`.
2. Click `Import Customer CSV`.
3. Upload the prepared customer CSV.
4. Show import stats:
   - processed rows
   - inserted count
   - updated count
   - invalid count
   - labels created
5. Use search, labels, or saved filters to show the imported customer segment.

### 4. Transaction Data Demo

Current best path:

1. Explain that transaction ingestion is prepared through the deployment data-loader path for this build.
2. Go to `/transactions`.
3. Show seeded/imported transaction rows, search, linked customer UID, and saved filters.
4. Use `/transactions/filters` to show customer-filter plus date-range scoping.

If the demo must include an actual transaction CSV upload button, add it before the demo. Minimum implementation should include:

- `importTransactionsCsv` server action in `app/actions/transactions_actions.ts`
- CSV parser/UI in the transactions workspace
- accepted headers for `customerUid`, `transactionDate`, `description`, `referenceNumber`, and optional metadata columns
- validation that referenced customers exist
- import stats matching customer import style
- documentation updates in `docs/TRANSACTIONS.md` and this file

### 5. Workflow Demo

1. Go to `/workflows`.
2. Create `Monthly Current Savings Statement Workflow`.
3. Open the workflow editor.
4. Configure the statement node with the published statement template.
5. Configure the email node with the demo email template.
6. Configure the SMS node with the demo SMS template.
7. In workflow details, set:
   - trigger cron, for example `0 9 1 * *`
   - statement period strategy, preferably previous calendar month
8. Save the draft.
9. Click `Run now` from the workflow row or editor header (new workflows start `active`, so no publish step is required).

Demo caveats:

- `Test Run` is intentionally a dry/test execution that saves the current draft first.
- `Run now` executes the persisted workflow definition immediately with dummy providers and does not save unsaved editor changes first.
- Real providers are not called.
- Cron scheduling is stored as workflow configuration, but no scheduler or worker launches workflows automatically yet.
- WhatsApp is visible as a future channel but blocked for test-run/run execution.
- Avoid `custom_range` for the statement period because runtime execution does not support it yet.
- Archived workflows cannot be tested or run; reactivate first (Activate/Deactivate from the status menu).

### 6. Report Demo

1. Go to `/workflows/reports`.
2. Filter to the demo workflow.
3. Show summary cards:
   - total logs
   - unique customers
   - email accepted
   - SMS accepted
   - failed
   - skipped
4. Show run summaries:
   - accepted
   - skipped
   - failed
5. Show recipient-level delivery logs.
6. Explain current status language:
   - `accepted` means dummy provider accepted the message, equivalent to "sent" for the demo
   - `skipped` means recipient data was missing or not eligible
   - `failed` means rendering or dummy delivery logic failed

## Gaps To Close Before A Polished Demo

### Phase 1: Minimal Input And Thinking

These are mostly polish, copy alignment, demo-data preparation, or small UI tweaks. They do not require major product decisions.

- Completed: replace the root starter page with a redirect to `/dashboard`.
- Completed: replace hardcoded sidebar user/team sample data with authenticated session data and demo-safe LedgixPro workspace copy.
- Completed: include SMS in the default workflow graph so create-page copy matches behavior.
- Completed: prepare known-good demo CSV files and seed data:
  - one customer CSV with valid contact and opt-in columns
  - transaction data loaded through the current seed/script path
  - one customer filter and one transaction date filter with predictable counts
- Completed: seed one published statement template for the workflow section, while still allowing the presenter to show the approval flow manually.
- Completed: seed one email template and one SMS template with supported workflow variables.
- Completed: add top-level failed/skipped cards to `/workflows/reports` so "sent vs failed" is visible at a glance.
- Completed: use demo script language that says `accepted` equals dummy-provider accepted, rather than claiming real delivery.
- Completed: keep scheduling framed as configured automation metadata, then run the workflow manually with `Run now`.

Recommended Phase 1 outcome: a guided demo feels polished, truthful, and smooth even though transaction ingestion and scheduled execution are not fully productized yet.

### Phase 2: Bigger Changes

These need product choices, deeper implementation, or broader testing.

- Add in-app transaction CSV import. Today transaction CSV is seed/script-backed, not UI-backed.
  - Add `importTransactionsCsv` in `app/actions/transactions_actions.ts`.
  - Add CSV parser and upload UI in the transactions workspace.
  - Validate `customerUid`, `transactionDate`, `description`, `referenceNumber`, and optional metadata columns.
  - Validate that referenced customers exist.
  - Return import stats similar to customer import.
  - Update `docs/TRANSACTIONS.md` and this demo plan.
- Decide whether current/savings account type must be structured.
  - Today it is represented through template naming, labels, copy, or metadata.
  - A structured version likely needs field-catalog, CSV ingestion, template data contract, filter, and UI changes.
- Implement real scheduled execution if the demo must show time-based automation.
  - The workflow definition already stores a schedule trigger and cron expression.
  - The editor already exposes the cron field.
  - Run history already records trigger type.
  - Missing piece: a scheduler/worker route that finds due active workflows and calls the workflow runtime.
- Add broader runtime integration tests for statement generation, dummy delivery, run history, generated artifacts, and report aggregation.
- Decide whether live provider delivery belongs in the demo scope. The current flow is intentionally dummy/test mode.

## Suggested Demo Script

Use this talk track:

1. "We start by creating the statement layout and its data contract."
2. "For this demo, current/savings is represented as the template type through name, labels, and statement content."
3. "Customer upload is live in the product, so we import the customer CSV and immediately get import stats."
4. "Transaction data is already prepared in this demo environment from the transaction CSV loader; the product can filter and scope it by customer and date."
5. "The workflow combines the published statement template with dummy communication nodes."
6. "This run does not send real messages. It generates statements and records dummy email/SMS audit rows."
7. "The reports page shows accepted, skipped, and failed delivery outcomes at run and recipient level."
8. "Run now executes the workflow immediately; there's no separate publish step, the cron schedule is configured here as metadata until clock-driven execution is added."
