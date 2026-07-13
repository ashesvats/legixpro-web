# Workflow Node Editor Goal

This document defines the implementation goal for the workflow module and node-based workflow editor.

It captures the current product decisions for how statement templates, communication templates, workflow JSON, scheduling, dry runs, and future live runs should work together.

## Goal

Build a complete workflow system with:

- a node-based visual editor powered by React Flow
- workflow JSON as the source of truth
- statement-template execution as a first-class workflow node
- dry communication processing and dry runner analytics first
- a data model that can be reused later for live communication runs

## Product Decisions

These decisions are now considered the working direction for implementation.

### Statement Template Ownership

The statement template owns:

- layout
- detected data contracts
- saved customer filter reference
- saved transaction filter reference
- runtime PDF configuration
- whether a statement period is required

The statement template does not own:

- monthly, quarterly, weekly, or yearly structured cadence
- workflow schedule
- workflow trigger behavior
- workflow run mode such as dry or live

The template name may include business wording such as `Credit Card Monthly Statement`, but the system must treat that as display naming only, not structured scheduling metadata.

### Workflow Ownership

The workflow owns:

- schedule
- statement period resolution for each run
- dry vs live mode
- communication execution orchestration
- execution history and analytics

The workflow computes `statement.period.from` and `statement.period.to` at runtime based on its trigger or schedule strategy.

### Source Of Truth Rule

Workflow JSON is the business source of truth.

React Flow is the editor surface only.

Persist separately:

- semantic workflow definition JSON
- editor layout state such as node positions and viewport

Do not use raw React Flow graph JSON as the persisted business model.

## MVP Scope

The MVP should support this flow:

1. Select a published statement template.
2. Resolve its saved customer and transaction filters.
3. Resolve the statement period from workflow schedule context.
4. Generate the statement PDF into the configured folder.
5. Create dry communication execution records and analytics rows.
6. Stop before actual provider delivery.

The same analytics tables used by dry run must also support future live execution.

## Architecture Direction

### Template Editor

The template editor should continue to focus on template authoring only:

- layout design
- detected required fields
- saved audience filters
- runtime PDF configuration
- communication compatibility metadata where needed

The template editor should not become a workflow builder.

### Workflow Editor

The workflow editor should be a separate module with:

- React Flow canvas
- node palette
- inspector panel for selected node config
- validation layer against workflow JSON
- publish/draft lifecycle

For MVP, keep the graph simple. Avoid audience-selection nodes because the audience is owned by the statement template.

### Execution Model

Use a node registry pattern:

- each workflow node type has schema, defaults, UI config, validation, and runner implementation
- the runner compiles workflow JSON, validates it, topologically orders executable nodes, and records per-step results

## Core Workflow Node Types For MVP

### `statement.run_template`

Responsibilities:

- load a published statement template
- resolve saved audience filters from the template
- resolve statement period from workflow runtime context
- render statement PDFs
- persist generated artifact metadata

### `communication.dry_record`

Responsibilities:

- reference a communication template
- write execution intent and result rows
- capture success, skipped, and failed states
- not send through any external delivery provider

## Suggested Persistence Model

### Workflow Definition

Store semantic workflow JSON in a workflow record.

Suggested top-level shape:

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
      "id": "comm_1",
      "type": "communication.dry_record",
      "config": {
        "communicationTemplateId": "comm_123",
        "channel": "email"
      }
    }
  ],
  "edges": [
    {
      "from": "statement_1",
      "to": "comm_1"
    }
  ]
}
```

### Workflow Editor State

Store editor-only state separately:

```json
{
  "viewport": {
    "x": 0,
    "y": 0,
    "zoom": 1
  },
  "nodeLayout": {
    "statement_1": {
      "x": 120,
      "y": 180
    },
    "comm_1": {
      "x": 460,
      "y": 180
    }
  }
}
```

### Analytics And Execution Tables

Keep dry and live execution in the same table family.

Suggested records:

- `workflow_runs`
- `workflow_run_steps`
- `communication_runs`
- `communication_run_events`
- `generated_artifacts`

Each run should track:

- workflow id
- run mode: `dry` or `live`
- node id
- node type
- status
- input snapshot
- output snapshot
- error snapshot
- timestamps

## Ordered Implementation Checklist

### Phase 1: Finalize Statement Template Boundaries

- [x] Remove any remaining template-level workflow logic that is not needed for MVP.
- [x] Keep saved customer and transaction filter references in the statement template.
- [x] Keep statement period as a required runtime input, not as monthly/weekly/yearly template metadata.
- [x] Update template validation so template publish checks template integrity only.
- [x] Update docs to reflect the final template-vs-workflow ownership split.

### Phase 2: Define Workflow Domain Model

- [x] Create workflow JSON schema with `trigger`, `inputs`, `nodes`, and `edges`.
- [x] Create separate editor-layout schema for viewport and node positions.
- [x] Define node-type registry contracts for schema, defaults, validation, and runner handlers.
- [x] Define publish-time validation rules for workflows.
- [x] Decide draft, published, and archived workflow lifecycle states.

### Phase 3: Create Workflow Persistence And Analytics Schema

- [x] Add workflow persistence tables and Prisma models.
- [x] Add workflow editor-state persistence.
- [x] Add `workflow_runs` table.
- [x] Add `workflow_run_steps` table.
- [x] Add `communication_runs` table.
- [x] Add `communication_run_events` table.
- [x] Add `generated_artifacts` table.
- [x] Ensure dry and live execution can share the same schema.

### Phase 4: Build Workflow Editor MVP

- [x] Create workflow list page and create-workflow flow.
- [x] Create workflow editor page with React Flow.
- [x] Add node palette for MVP node types.
- [x] Add inspector panel for editing selected node config.
- [x] Persist semantic workflow JSON separately from editor layout state.
- [x] Add graph validation and inline errors.
- [x] Add save draft, publish, and version-safe update behavior.

### Phase 5: Implement Statement Execution Node

- [x] Build `statement.run_template` node schema and inspector UI.
- [x] Load published statement templates as selectable node inputs.
- [x] Resolve template-owned customer and transaction filters at runtime.
- [x] Resolve statement period from workflow input strategy.
- [x] Generate PDFs using existing statement rendering pipeline.
- [x] Store output artifact metadata for downstream nodes.

### Phase 6: Implement Dry Communication Processor

- [x] Build `communication.dry_record` node schema and inspector UI.
- [x] Load communication templates as selectable node inputs.
- [x] Consume outputs from upstream statement execution.
- [x] Write dry communication execution records without delivery.
- [x] Record success, skipped, and failed outcomes in analytics tables.

### Phase 7: Implement Workflow Runner

- [x] Build workflow compiler and validation pipeline.
- [x] Build topological execution planner.
- [x] Build node handler registry and runtime context.
- [x] Create run record before execution begins.
- [x] Record per-step state transitions and outputs.
- [x] Support dry mode end-to-end.
- [x] Expose enough runtime data for future live mode.

### Phase 8: Publish-Time And Runtime Validation

- [x] Validate referenced templates are published.
- [x] Validate workflow provides statement-period strategy when required by template.
- [x] Validate communication node requirements against available upstream outputs.
- [x] Validate graph connectivity and block unsupported edge patterns.
- [x] Add dry-run preview or preflight checks before publish if helpful.

### Phase 9: Live Communication Extension

- [ ] Add live communication node behavior on top of dry-run analytics schema.
- [ ] Plug in delivery providers without changing run-history fundamentals.
- [ ] Add provider response events into `communication_run_events`.
- [ ] Reuse existing dry-run execution records and status model.

## Statement Editor Checklist

This is the statement-editor-specific checklist that should be completed before the workflow editor becomes the main execution surface.

### Definition Model Cleanup

- [x] Remove `audienceScope.requiresCustomerFilter` from the statement-template definition model.
- [x] Remove `audienceScope.requiresTransactionFilter` from the statement-template definition model.
- [x] Remove `audienceScope.joinRule` from the statement-template definition model.
- [x] Remove `audienceScope.statementPeriodRule` from the statement-template definition model.
- [x] Keep `audienceScope.customerFilterRef` as the saved customer audience reference.
- [x] Keep `audienceScope.transactionFilterRef` as the saved transaction scope reference.
- [x] Keep `dataContract.statementPeriod.required` as the only template-level statement-period contract.

### Statement Editor UI Cleanup

- [x] Keep the template editor focused on layout, required data, saved filters, and runtime PDF settings.
- [x] Remove any remaining audience UI that implies users must define workflow scope rules inside the template editor.
- [x] Remove any remaining template UI that implies monthly, quarterly, weekly, or yearly are structured template settings.
- [x] Make the audience tab purely about selecting saved customer and transaction filters.
- [x] Keep runtime PDF configuration in the template editor.
- [x] Keep communication compatibility metadata only if it is truly template-owned and useful before workflow execution exists.

### Validation Changes

- [x] Update template publish validation to check template integrity only, not workflow scheduling rules.
- [x] Stop validating missing customer-filter requirement flags because the flags should no longer exist.
- [x] Stop validating missing transaction-filter requirement flags because the flags should no longer exist.
- [x] Stop validating audience join fields because join configuration is not user-managed.
- [x] Keep validating statement-period requirement as a runtime contract for downstream workflow execution.
- [x] Keep validating runtime PDF variables and output configuration.

### Persistence And Migration

- [x] Add migration logic so existing template definitions with removed audience fields still load safely.
- [x] Normalize legacy statement-template definitions into the simplified template-owned shape.
- [x] Keep compatibility mirrors such as `source` and `dataSource` aligned with the structured definition.

### Documentation

- [x] Update `docs/TEMPLATE.md` to reflect the final template ownership model.
- [x] Update `docs/TEMPLATE_EDITOR.md` to reflect the simplified audience and period model.
- [x] Keep this workflow goal document aligned with the statement-editor implementation as it changes.

### Ready-For-Workflow Gate

- [x] Confirm a published statement template exposes everything the workflow runner needs:
  - [x] layout DSL
  - [x] detected customer fields
  - [x] detected transaction fields
  - [x] saved customer filter reference
  - [x] saved transaction filter reference
  - [x] statement-period required flag
  - [x] runtime PDF configuration
- [x] Confirm the statement template no longer owns schedule or cadence semantics.
- [x] Confirm workflow runtime can supply `statement.period.from` and `statement.period.to` without any extra template scheduling metadata.

## Immediate Next Build Order

If implementation starts now, the recommended order is:

1. Finalize statement-template ownership and cleanup.
2. Define workflow JSON and analytics persistence.
3. Build workflow editor with separate layout state.
4. Implement `statement.run_template`.
5. Implement `communication.dry_record`.
6. Implement workflow runner.
7. Add publish validation.
8. Extend to live delivery.

## Notes

- Audience remains template-owned for MVP.
- Schedule remains workflow-owned.
- Statement period values come from workflow execution context.
- Template duplication remains a valid product path for customer-specific variants.
- The workflow editor should stay execution-focused, not become a second template editor.
- Phase 9 is intentionally future-facing. The current goal is considered complete when dry execution, analytics persistence, and editor-driven run history work end-to-end without provider delivery.
