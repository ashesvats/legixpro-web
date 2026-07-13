# Workflow Typed Node Validation Plan

Status: implemented in the current workflow editor/runtime architecture. Keep this document as the rationale and phase breakdown behind the shipped schema `2` typed-node model.

This document defines the next workflow-editor evolution after the current MVP.

The goal is to move from one generic dry communication node toward real channel-specific workflow nodes with typed input and output validation.

This plan is intentionally product-first and implementation-ready, but it does not require immediate live delivery support.

## Goal

Extend the workflow system so that:

- statement execution remains the upstream source node
- communication is represented by separate channel nodes
- node connections are validated by input/output type compatibility
- template-variable compatibility is validated before save and publish
- WhatsApp is visible in the product direction but marked `coming soon`

## Scope

This plan covers:

- workflow semantic JSON changes
- node registry changes
- editor validation changes
- inspector and node-config expectations
- save-time and publish-time validation
- dry-run execution implications

This plan does not yet cover:

- live provider delivery
- retry or queue orchestration
- multi-step branching beyond the current statement-to-communication flow
- advanced transformation nodes

## Target Node Model

The typed workflow graph should move to these node types:

### `statement.run_template`

Purpose:

- execute one published statement template
- resolve audience scope and statement period
- generate statement artifacts and normalized output payload

### `communication.email`

Purpose:

- consume statement output
- bind statement output into an email communication template
- record dry email execution data

### `communication.sms`

Purpose:

- consume statement output
- bind statement output into an SMS communication template
- record dry SMS execution data

### `communication.whatsapp`

Purpose:

- represent the planned WhatsApp delivery path
- remain visible in the node system for future architecture alignment

Current product behavior:

- mark as `coming soon`
- do not allow execution
- optionally hide from normal add-node flows or show as disabled

## Why Split The Generic Communication Node

The current generic communication node is useful for MVP, but it becomes limiting because:

- email, SMS, and WhatsApp have different template catalogs
- each channel expects different variable sets
- each channel has different payload constraints
- a generic channel switch delays validation until too late

Separate node types let the system validate earlier and more explicitly.

## Core Design Principle

Validation must happen at two levels:

1. edge compatibility validation
2. template-variable compatibility validation

The graph should validate both:

- can these two node types connect?
- can this selected downstream node actually consume the upstream payload?

## Type-Based Input And Output Contracts

Each node type should declare a contract in the node registry.

Suggested contract shape:

- node type id
- display label
- allowed input types
- produced output types
- config schema
- validation rules
- execution handler
- availability state such as `active` or `coming_soon`

## Initial IO Contracts

### `statement.run_template`

Inputs:

- workflow runtime context
- statement period strategy

Outputs:

- `statement.rendered`

Minimum payload expectation:

- statement template id
- customer identity context
- resolved statement period
- generated artifact metadata
- communication-safe derived variables

### `communication.email`

Inputs:

- `statement.rendered`

Outputs:

- `communication.email.dry_result`

Minimum payload expectation:

- email-recipient-capable customer data
- statement artifact reference or link
- variables required by the selected email template

### `communication.sms`

Inputs:

- `statement.rendered`

Outputs:

- `communication.sms.dry_result`

Minimum payload expectation:

- sms-recipient-capable customer data
- SMS-safe variables required by the selected SMS template
- optional short-link or artifact reference if supported by product rules

### `communication.whatsapp`

Inputs:

- `statement.rendered`

Outputs:

- none while `coming soon`

Behavior:

- save-time validation may allow presence as a planned node only if the product wants drafts to model future flows
- publish-time validation should block execution while the node remains unavailable

## Allowed Connection Matrix

The first typed version should keep the graph strict.

Allowed:

- `statement.run_template -> communication.email`
- `statement.run_template -> communication.sms`
- `statement.run_template -> communication.whatsapp`

Blocked:

- `communication.email -> communication.sms`
- `communication.sms -> communication.email`
- `communication.* -> statement.run_template`
- `communication.* -> communication.*`

Additional workflow rule:

- communication nodes remain terminal nodes in this phase

## Variable Compatibility Model

Allowed edge types alone are not enough.

Even when a connection is allowed, the selected downstream template may require variables that the upstream statement output does not provide.

Validation should compare:

1. variables produced by `statement.run_template`
2. variables required by the selected communication template
3. recipient requirements for the channel

### Email Validation Examples

Validate presence of:

- recipient email source
- statement link or artifact access strategy
- all email-template variables declared as required

### SMS Validation Examples

Validate presence of:

- recipient phone source
- all SMS-template variables declared as required
- any product-specific length or short-link requirements if introduced later

### WhatsApp Validation Examples

For now:

- block publish
- show `coming soon`

## Validation Layers

### Editor-Time Validation

Show immediate validation in the builder when:

- node types are connected illegally
- required template selection is missing
- upstream node is missing
- required variables cannot be satisfied
- recipient channel requirements are missing

### Save-Time Validation

Block or warn on:

- malformed node config
- invalid edge types
- missing required template selection

Save-time should allow reasonable draft iteration where possible, but the system must preserve enough error detail to reopen the draft safely.

### Publish-Time Validation

Publish should be stricter than save.

Block publish when:

- any edge violates the type matrix
- required variables are unresolved
- required recipient data is unavailable
- any `coming soon` node is present in an executable path
- cycles exist

## Semantic JSON Direction

The workflow definition should move from one generic communication node to explicit types.

Suggested direction:

```json
{
  "schemaVersion": 2,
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
        "communicationTemplateId": "email_tmpl_123"
      }
    },
    {
      "id": "sms_1",
      "type": "communication.sms",
      "config": {
        "communicationTemplateId": "sms_tmpl_123"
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

## Migration Direction

The current generic node likely needs a schema migration strategy.

Suggested migration behavior:

- if old node type is `communication.dry_record` with `channel=email`, migrate to `communication.email`
- if old node type is `communication.dry_record` with `channel=sms`, migrate to `communication.sms`
- if old node type is `communication.dry_record` with `channel=whatsapp`, migrate to `communication.whatsapp`

Migration should preserve:

- node ids
- layout state
- selected template ids

## Editor UX Direction

### Add Node Experience

The add-node menu should expose:

- `Statement Template`
- `Email`
- `SMS`
- `WhatsApp` marked `coming soon`

### Inspector Experience

Each node inspector should be type-specific.

`statement.run_template` inspector:

- statement template picker
- statement output summary

`communication.email` inspector:

- email template picker
- variable compatibility summary
- recipient availability summary

`communication.sms` inspector:

- SMS template picker
- variable compatibility summary
- recipient availability summary

`communication.whatsapp` inspector:

- `coming soon` state
- no executable config

### Validation UX

Validation messages should identify:

- node id
- node type
- missing input type or invalid edge
- missing variables or recipient requirements

## Execution Model Direction

Dry execution should remain simple:

- statement node executes first
- downstream communication nodes consume normalized statement output
- each communication node records dry execution events in its own channel context

Important rule:

- communication nodes should not need to understand raw statement-template internals
- they should consume normalized statement output only

## Recommended Data-Contract Strategy

Use one canonical statement output contract and adapt it per channel node.

This keeps:

- statement generation logic centralized
- channel-specific requirements separate
- future delivery extension easier

In practice:

- `statement.run_template` produces normalized workflow data
- `communication.email` maps that data to email-template variables
- `communication.sms` maps that data to sms-template variables
- `communication.whatsapp` will later map that same data to WhatsApp-template variables

## Risks

### Risk: Variable Contracts Drift Across Modules

Communication templates and statement outputs may evolve independently.

Mitigation:

- define explicit required-variable metadata for communication templates
- validate against normalized upstream output, not ad hoc field names

### Risk: Migration Ambiguity

Old generic communication nodes may not always map cleanly.

Mitigation:

- build a deterministic migration for known channel values
- flag unknown states as validation errors after migration

### Risk: Premature Graph Complexity

Too many node types too early can complicate the editor.

Mitigation:

- keep phase-one typed nodes limited to statement, email, SMS, and WhatsApp placeholder
- keep communication nodes terminal

## Ordered Plan

### Phase 1: Finalize Node Contracts

- define canonical `statement.rendered` output contract
- define required input contract for `communication.email`
- define required input contract for `communication.sms`
- define placeholder availability contract for `communication.whatsapp`
- define the allowed connection matrix

### Phase 2: Upgrade Workflow Schema

- introduce explicit node types for email, SMS, and WhatsApp
- version workflow semantic JSON to a new schema version
- add migration from generic communication nodes

### Phase 3: Extend Validation Engine

- add edge type compatibility validation
- add node input/output compatibility checks
- add communication-template variable compatibility checks
- add recipient requirement checks per channel
- block publish for `coming soon` nodes

### Phase 4: Update Editor UX

- update add-node menu to show real channel nodes
- show WhatsApp as `coming soon`
- make inspector node-type-specific
- surface typed validation messages in a clearer format

### Phase 5: Adapt Dry Runner

- compile typed nodes from the new registry
- execute statement output once per path
- feed normalized statement output into email and SMS dry handlers
- persist channel-specific dry-run metadata

### Phase 6: Cleanup And Documentation

- update workflow docs and examples to schema version `2`
- document the node registry IO contract
- document communication-template variable compatibility rules

## Decision Summary

Current recommendation:

- replace the generic communication node with separate `email`, `sms`, and `whatsapp` node types
- treat statement output as the canonical upstream payload
- enforce edge-level type validation
- enforce template-variable compatibility validation
- keep WhatsApp visible in the model but non-executable as `coming soon`

This gives the workflow editor a real application-ready node model without requiring live delivery support yet.
