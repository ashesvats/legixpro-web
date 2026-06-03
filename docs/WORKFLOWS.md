# Workflows Module

This document describes the phase 1 workflow module used to configure reusable workflow definitions without executing them yet.

## Overview

The workflow module provides:

- reusable `WorkflowAudience` resources built from existing customer and optional transaction filters
- reusable `WorkflowDocumentDefinition` resources built from published statement templates
- `WorkflowDefinition` drafts that compile into a normalized JSON graph for a future runner
- approval and activation flow that freezes referenced audience, document, and communication template snapshots

Current protected routes:

- `app/(protected)/workflows/page.tsx`
- `app/(protected)/workflows/audiences/page.tsx`
- `app/(protected)/workflows/documents/page.tsx`
- `app/(protected)/workflows/[id]/edit/page.tsx`

## Data Model

Prisma schema location:

- `prisma/schema.prisma`

Primary entities:

- `WorkflowAudience`
  - references one required `CustomerFilter`
  - references one optional `TransactionFilter`
  - stores a reusable audience name and optional description
- `WorkflowDocumentDefinition`
  - references one published `Template`
  - stores `outputFormat`, `filenamePattern`, `linkTtlDays`, and optional `storageFolderNodeId`
  - v1 supports `PDF` only
- `WorkflowDefinition`
  - stores workflow lifecycle state, trigger metadata, draft graph JSON, and compiled JSON
  - activation freezes snapshots into `compiledDefinition` to prevent drift from later template or filter edits

## Workflow Graph Contract

Phase 1 stores a graph-shaped JSON document even though the editor is a structured linear composer.

Current v1 node types:

- `trigger.manual`
- `trigger.schedule`
- `audience.load`
- `document.generate_statement`
- `communication.send_email`
- `communication.send_sms`

The compiler validates:

- exactly one trigger node
- exactly one audience node
- at most one document node
- communication steps are downstream of the audience step
- template variable mappings that require statement outputs are downstream of a document step
- no cycles
- one connected flow

## Variable Mapping

Phase 1 does not add a new `statement.*` root to Email or SMS authoring.

Instead, workflow mappings connect template variables to workflow output keys such as:

- `statement.url`
- `statement.period`
- `statement.total_due`
- `statement.pdf`

At activation time, the workflow compiler snapshots the selected Email or SMS template along with its `template.*` variable mappings so future execution can use a stable contract.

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

## Notes

- Phase 1 stops at authoring, validation, approval, and JSON compilation.
- It does not execute schedules, generate statement assets, send delivery provider traffic, or expose secure statement URLs yet.
- WhatsApp templates are intentionally excluded from executable workflow steps in v1 because the current WhatsApp module is still mock-library based.
