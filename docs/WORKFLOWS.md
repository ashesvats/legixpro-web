# Workflows Module

This document describes the current workflow authoring module for building reusable statement delivery workflows without executing them yet.

## Overview

The workflow module now provides:

- a business-friendly wizard for authoring workflows step by step
- a JSON mode for editing the canonical authored workflow definition directly
- a compile pipeline that converts authored JSON into the internal execution graph used for validation, approval, and activation snapshots
- an approval and activation flow that freezes referenced resources so active workflows do not drift after later template or filter edits

Current protected routes:

- `app/(protected)/workflows/page.tsx`
- `app/(protected)/workflows/[id]/edit/page.tsx`

## Data Model

Prisma schema location:

- `prisma/schema.prisma`

Primary entity:

- `WorkflowDefinition`
  - stores lifecycle state, trigger metadata, the canonical `draftDefinition` JSON, a legacy-compatible `draftGraph` JSON field, and the activation-time `compiledDefinition`
  - `draftDefinition` is the source of truth for authoring
  - `compiledDefinition` is only written when the workflow is activated

Compatibility behavior:

- existing rows may still rely on `draftGraph`
- editor reads prefer `draftDefinition`
- if `draftDefinition` is absent, the editor converts `draftGraph` into authored JSON in memory
- the first successful save persists `draftDefinition`

## Authoring Contract

The authored workflow JSON is shaped around wizard sections instead of graph nodes:

```json
{
  "version": 1,
  "name": "Monthly statement delivery",
  "description": "Send monthly statements to opted-in customers.",
  "trigger": {
    "type": "schedule",
    "schedule": {
      "mode": "cron",
      "expression": "0 9 1 * *",
      "timezone": "Asia/Kolkata"
    }
  },
  "targeting": {
    "customerFilterId": "ck...",
    "transactionFilterId": "ck..."
  },
  "statement": {
    "templateId": "ck...",
    "output": {
      "format": "PDF",
      "filenamePattern": "Statement_{{customer.fullName}}",
      "storageFolderNodeId": "ck...",
      "linkTtlDays": 30
    }
  },
  "messages": [
    {
      "id": "email_primary",
      "type": "email",
      "templateId": "ck...",
      "templateMappings": [
        {
          "templateKey": "statement_link",
          "outputKey": "statement.url"
        }
      ]
    }
  ]
}
```

Draft defaults for newly created workflows:

- manual trigger
- empty targeting ids
- `statement: null`
- empty `messages`

## Wizard UX

The editor exposes these business-facing steps:

1. `Workflow Details`
2. `When It Runs`
3. `Who It Applies To`
4. `Statement Template`
5. `Report Generation`
6. `Messages`
7. `Review & Activate`

Available preview affordances:

- customer filter summary and customer count
- transaction filter summary with customer and transaction counts
- published statement template version display
- filename pattern preview using sample values
- direct links to open the selected statement, email, or SMS template editor
- plain-English review summary before approval
- compact blue-accent step navigation so operators can jump between sections quickly
- separated step detail headers with inline status context for the active workflow section
- collapsible message-step cards so delivery steps stay scannable while still exposing full variable mapping controls on demand

JSON mode rules:

- edits the same canonical `draftDefinition` object used by the wizard
- shows schema errors inline
- only allows switching back to the wizard when the JSON matches the supported authored schema

## Compile Pipeline

Authoring and execution are now separated into two stages:

1. Validate the authored `draftDefinition` JSON.
2. Compile it into the graph contract and run graph validation plus snapshotting.

Compiled graph node types remain:

- `trigger.manual`
- `trigger.schedule`
- `audience.load`
- `document.generate_statement`
- `communication.send_email`
- `communication.send_sms`

Compiler guarantees:

- exactly one trigger node
- exactly one audience node
- at most one document node
- communication steps stay downstream of the audience step
- template mappings that reference statement outputs require a document step upstream
- no cycles
- one connected flow

At activation time the compiler snapshots:

- selected customer filter definition
- selected transaction filter definition, if present
- selected published statement template version and source
- selected email or SMS templates with variable contracts and workflow mappings

## Variable Mapping

Workflow mappings connect communication template variables to workflow output keys such as:

- `statement.url`
- `statement.period`
- `statement.total_due`
- `statement.pdf`
- `statement.asset_id`
- `statement.file_path`

The workflow module does not inject a new `statement.*` namespace into template authoring. The workflow stores the mapping contract separately and snapshots it at activation time.

## Lifecycle And Permissions

Workflow statuses:

- `DRAFT`
- `PENDING_APPROVAL`
- `ACTIVE`
- `ARCHIVED`

RBAC alignment:

- page and read access uses `workflows:view`, `workflows:manage`, or `workflows:approve`
- draft create and edit uses `workflows:manage`
- activation uses `workflows:approve`

Behavior notes:

- saving a draft persists the authored JSON even if validation issues remain
- submitting for approval and activating still require a successful compile
- active workflows keep stable snapshots even if referenced filters or templates change later

## Notes

- This phase still stops at authoring, validation, approval, and JSON compilation.
- It still does not execute schedules, generate statement assets, send provider traffic, or expose secure statement URLs yet.
- WhatsApp templates remain excluded from workflow steps in v1 because the current WhatsApp module is still mock-library based.
