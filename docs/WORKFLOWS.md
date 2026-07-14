# Workflows

This document is the current source of truth for the workflow module.

It covers workflow ownership, persisted shapes, the React Flow editor boundary, and the current typed node model for statement generation plus channel-specific test communication execution.

The current implementation includes editor-driven test execution, manual execution for active or inactive workflows, persisted run history, generated statement artifacts, typed node validation, dummy delivery APIs, auditable email/SMS delivery logs, and workflow-focused communication reporting. Live provider delivery remains a follow-up on top of the same run-history tables.

## Ownership Split

Statement templates own:

- layout DSL
- detected customer and transaction field contracts
- saved customer filter reference
- saved transaction filter reference
- runtime PDF/output configuration
- whether statement period is required at runtime

Workflows own:

- schedule and trigger cron
- statement-period strategy
- node orchestration and graph structure
- lifecycle status (active/inactive/archive) and runtime stage (idle/in_progress/error)
- test versus live execution mode
- run history and analytics tables

## Source Of Truth

Persist workflow data in two documents:

1. Semantic workflow definition JSON
2. Editor layout state JSON

The React Flow canvas is an editor surface only. Raw React Flow graph JSON is not the business source of truth.

## Semantic Workflow Definition

Current schema version: `2`

```json
{
  "schemaVersion": 1,
  "trigger": {
    "type": "schedule",
    "cron": "0 0 1 * *"
  },
  "inputs": {
    "statementPeriod": {
      "strategy": "previous_calendar_month"
    }
  },
  "nodes": [
    {
      "id": "statement_1",
      "type": "statement.run_template",
      "config": {
        "statementTemplateId": "tmpl_123"
      }
    },
    {
      "id": "email_1",
      "type": "communication.email",
      "config": {
        "communicationTemplateId": "comm_123"
      }
    },
    {
      "id": "sms_1",
      "type": "communication.sms",
      "config": {
        "communicationTemplateId": "sms_123"
      }
    }
  ],
  "edges": [
    {
      "from": "statement_1",
      "to": "email_1"
    },
    {
      "from": "statement_1",
      "to": "sms_1"
    }
  ]
}
```

## Editor Layout State

```json
{
  "viewport": {
    "x": 0,
    "y": 0,
    "zoom": 1
  },
  "nodeLayout": {
    "statement_1": {
      "x": 80,
      "y": 140
    },
    "comm_1": {
      "x": 420,
      "y": 140
    }
  }
}
```

## Lifecycle

A workflow has two independent fields:

- `status`: the lifecycle state a user manages directly. Values are `active`, `inactive`, and `archive`. There is no publish step; workflows are runnable as soon as they are created.
- `stage`: runtime state set by the execution engine. Values are `idle`, `in_progress`, and `error`. `executeWorkflowRun` sets `stage = in_progress` when a run starts, `idle` when it completes successfully, and `error` when it fails (test and manual runs alike).

Current editor behavior:

- new workflows start as `active` / `idle`
- saving a workflow increments `version` and does not change `status` or `stage`
- a `setWorkflowStatus` action lets a user Activate, Deactivate, or Archive a workflow from the list row menu or the editor header
- `Test` saves the current editor draft and executes it as a test run; it is blocked only when the workflow is `archive`
- `Run now` executes the persisted workflow definition and does not save editor draft changes first; it is blocked only when the workflow is `archive`

## MVP Nodes

### `statement.run_template`

Responsibilities:

- reference a published statement template
- resolve saved customer and transaction filter scope from the template
- resolve `statement.period.from` and `statement.period.to` from workflow runtime inputs
- generate PDF statement artifacts
- persist generated artifact metadata for downstream nodes

### `communication.email`

Responsibilities:

- reference an email communication template
- consume normalized statement output
- render dummy email payloads
- write `CommunicationRun`, `CommunicationRunEvent`, and `EmailLog` rows without provider delivery

### `communication.sms`

Responsibilities:

- reference an SMS communication template
- consume normalized statement output
- render dummy SMS payloads
- write `CommunicationRun`, `CommunicationRunEvent`, and `SmsLog` rows without provider delivery

### `communication.whatsapp`

Responsibilities:

- reserve the future WhatsApp delivery path in the semantic model
- remain visible in architecture and migration flows
- block test-run and manual execution while marked `coming soon`

## Validation Rules

Current validation layers include:

- statement nodes must reference published statement templates
- email and SMS nodes must reference an existing channel-specific communication template
- communication nodes must have upstream `statement.rendered` input
- graph edges must connect existing nodes
- self-loops are blocked
- communication nodes cannot feed downstream nodes in this phase
- root nodes must be statement nodes
- cycles are blocked by the execution planner
- email and SMS nodes validate required template variables against the selected statement node output contract
- email and SMS nodes validate recipient capability requirements against the selected statement node output contract
- draft save blocks malformed definitions, invalid edges, and missing required node config
- test-run and manual run also block typed compatibility errors and any `communication.whatsapp` node
- `archive` workflows cannot be tested or run; reactivate (`active` or `inactive`) first

## Persistence

Current Prisma models:

- `Workflow`
- `WorkflowRun`
- `WorkflowRunStep`
- `CommunicationRun`
- `CommunicationRunEvent`
- `EmailLog`
- `SmsLog`
- `GeneratedArtifact`

These tables are intended to support both dry and future live execution modes without changing run-history fundamentals.

Test and manual execution currently also persist:

- one `WorkflowRun` row per run
- one `WorkflowRunStep` row per node transition
- one `GeneratedArtifact` row per produced statement PDF
- one or more `CommunicationRun` and `CommunicationRunEvent` rows per communication node
- one `EmailLog` row per processed email recipient
- one `SmsLog` row per processed SMS recipient

Workflow runs triggered from the editor `Test` button currently execute with:

- `isTestRun = true`
- `providerMode = DUMMY`
- `triggerType = test`

Manual `Run now` executes an active or inactive workflow's persisted definition immediately with:

- `isTestRun = false`
- `mode = DRY` while live providers are not implemented
- `providerMode = DUMMY`
- `triggerType = manual`

The persisted `inputSnapshot.trigger` remains the workflow definition trigger. For a scheduled workflow, that means a manual run can record `triggerType = manual` while preserving the configured cron trigger in the input snapshot.

No real provider call is made during this phase.

Cron scheduling remains configuration only. No scheduler or worker launches workflows automatically in this build.

## Dummy Delivery APIs

Internal route handlers are available for dummy channel processing:

- `POST /api/workflows/dummy-email`
- `POST /api/workflows/dummy-sms`

Each endpoint accepts normalized workflow-delivery payloads, writes the corresponding audit log row, returns a deterministic accepted response, and does not contact a live provider.

The workflow runtime shares the same delivery logic as these route handlers so the API and in-product execution path stay aligned.

## Reporting

Workflow-focused reporting is available at `/workflows/reports`.

The reports surface supports:

- workflow filter
- channel filter
- status filter
- test-run flag filter
- date range filter
- per-run summary cards
- recipient-level email and SMS delivery log drill-down

## Current Scope

Implemented now:

- workflow list page with the protected-shell breadcrumb header
- create-workflow dialog for workflow name and description, with statement, email, and SMS nodes in the default draft graph
- React Flow editor
- detached protected-shell sidebar with inset workflow workspace framing
- permanent workflow canvas with an unframed node toolbar and independently scrollable inspector column
- workflow name in the settings-style breadcrumb and editor actions (Save, Test, Run now, status menu) in the content header
- workflow details and persisted JSON available from the Save dropdown's `Edit Details` dialog
- inspector, validation, and run-history side panel
- node palette
- type-specific inspector for statement, email, SMS, and WhatsApp placeholder nodes
- semantic definition validation
- typed input/output node validation
- separate editor-layout persistence
- `setWorkflowStatus` action (Activate / Deactivate / Archive) from the list row menu and the editor header
- `Test Run` execution from the workflow editor, available for `active` and `inactive` workflows
- manual `Run now` execution for `active` and `inactive` workflows from the list and editor
- statement-period strategy validation for published statement templates that require it
- server-side statement artifact generation and storage
- persisted `WorkflowRun` / `WorkflowRunStep` history in the editor
- runtime `stage` transitions (`idle` → `in_progress` → `idle`/`error`) recorded on every run
- concise run-result summaries (statements generated/skipped, per-channel sent/skipped/failed) surfaced in the list and editor after Test/Run now
- dummy communication analytics persistence for explicit email and SMS nodes
- auditable `EmailLog` / `SmsLog` delivery-ledger persistence
- workflow reports page for test-run communication analytics

Still pending:

- scheduler/worker execution for stored cron triggers
- live provider delivery extension on top of the existing test-run schema
- addable and executable WhatsApp workflow delivery

## References

- `app/actions/workflow_actions.ts`
- `components/workflows/WorkflowEditorClient.tsx`
- `components/workflows/editor/workflow-definition.ts`
- `docs/WORKFLOW_NODE_EDITOR_GOAL.md`
- `docs/WORKFLOW_TYPED_NODE_VALIDATION_PLAN.md`
