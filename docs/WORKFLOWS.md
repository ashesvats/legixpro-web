# Workflows

This document is the current source of truth for the workflow module.

It covers workflow ownership, persisted shapes, the React Flow editor boundary, and the current typed node model for statement generation plus channel-specific test communication execution.

The current implementation includes editor-driven test execution, persisted run history, generated statement artifacts, typed node validation, dummy delivery APIs, auditable email/SMS delivery logs, and workflow-focused communication reporting. Live provider delivery remains a follow-up on top of the same run-history tables.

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
- draft and published lifecycle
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

Current workflow states:

- `draft`
- `published`
- `archived`

Current editor behavior:

- new workflows start as `draft`
- saving a workflow increments `version`
- publishing validates the semantic definition and then marks the workflow as `published`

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
- block publish and dry execution while marked `coming soon`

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
- publish and test-run also block typed compatibility errors and any `communication.whatsapp` node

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

Test execution currently also persists:

- one `WorkflowRun` row per run
- one `WorkflowRunStep` row per node transition
- one `GeneratedArtifact` row per produced statement PDF
- one or more `CommunicationRun` and `CommunicationRunEvent` rows per communication node
- one `EmailLog` row per processed email recipient
- one `SmsLog` row per processed SMS recipient

All workflow runs triggered from the editor currently execute with:

- `isTestRun = true`
- `isDemo = false` by default unless a future caller opts in
- `providerMode = DUMMY`

No real provider call is made during this phase.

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
- test/demo flag filters
- date range filter
- per-run summary cards
- recipient-level email and SMS delivery log drill-down

## Current Scope

Implemented now:

- workflow list page
- create-workflow flow with statement, email, and SMS nodes in the default draft graph
- React Flow editor
- detached protected-shell sidebar with inset workflow workspace framing
- canvas-first builder layout with workflow details and persisted JSON moved into tabs
- editor toolbar and node-section cards with inspector, validation, and run-history side panel
- node palette
- type-specific inspector for statement, email, SMS, and WhatsApp placeholder nodes
- semantic definition validation
- typed input/output node validation
- separate editor-layout persistence
- draft save and publish flow
- `Test Run` execution from the workflow editor
- statement-period strategy validation for published templates that require it
- server-side statement artifact generation and storage
- persisted `WorkflowRun` / `WorkflowRunStep` history in the editor
- dummy communication analytics persistence for explicit email and SMS nodes
- auditable `EmailLog` / `SmsLog` delivery-ledger persistence
- workflow reports page for test-run communication analytics

Still pending:

- live provider delivery extension on top of the existing test-run schema
- addable and executable WhatsApp workflow delivery

## References

- `app/actions/workflow_actions.ts`
- `components/workflows/WorkflowEditorClient.tsx`
- `components/workflows/editor/workflow-definition.ts`
- `docs/WORKFLOW_NODE_EDITOR_GOAL.md`
- `docs/WORKFLOW_TYPED_NODE_VALIDATION_PLAN.md`
