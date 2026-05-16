# Workflow Architecture And UI Plan

This document defines the planned workflow feature for scheduled statement delivery. It is intended for engineers and AI agents implementing workflow UI, workflow configuration, and later runtime execution.

For statement-template authoring, see `docs/TEMPLATE.md`. For datasource configuration and normalized preview data, see `docs/DATA_SOURCE_CONFIGURATION.md`.

## Purpose

The workflow feature lets a user configure when a statement template should run, who should receive the output, and which delivery channels should be used.

The workflow system should support:

- selecting a statement template
- selecting a schedule or manual run mode
- selecting the audience from normalized master data
- mapping delivery targets such as email, phone, and WhatsApp number from master-data fields
- selecting one or more output channels such as Email, WhatsApp, and SMS
- assigning a channel-specific message template per channel
- rendering messages from compiled statement output rather than raw datasource files
- tracking workflow runs, recipient items, and channel delivery attempts

## Core Design Rule

Workflows must compile statement data once and reuse that compiled output across all enabled delivery channels.

Channel templates must not read raw CSV, raw text files, or raw datasource records directly. They should read from a normalized compiled output contract produced by statement execution.

This keeps:

- statement rendering consistent across PDF, email, WhatsApp, and SMS
- channel delivery logic independent from datasource storage details
- variable validation centralized around a stable output schema

## High-Level Architecture

The workflow feature has five major layers.

### 1. Statement Template Layer

The existing statement template remains the source of truth for statement layout, compiled business data, and document rendering.

It owns:

- statement template selection
- datasource configuration
- compiled statement variables
- rendered artifacts such as HTML or PDF

### 2. Channel Template Layer

Each delivery channel has its own lightweight template definition.

Examples:

- Email template: subject, body, attachment options
- WhatsApp template: provider template id, parameter mapping, media options
- SMS template: short text body

Current implementation status:

- Email templates now have a dedicated MJML authoring surface under `/email-templates`
- Email template rendering supports `customer.*` variables and returns resolved subject plus HTML
- Workflow execution is still pending; reuse the email render utility when Nodemailer or another provider is wired in

These templates should reference variables from compiled statement output only.

### 3. Workflow Definition Layer

The workflow definition stores configuration created by the user.

It owns:

- selected statement template
- schedule configuration
- audience selector configuration
- enabled output channels
- channel template bindings
- delivery recipient mappings
- workflow status such as draft, active, paused, archived

### 4. Execution Layer

The execution layer turns a workflow definition into actual runtime work.

It owns:

- schedule trigger or manual trigger
- audience resolution
- statement compilation per recipient
- channel message rendering
- send orchestration
- retries, failures, and status tracking

### 5. Channel Adapter Layer

Each provider integration is isolated behind an adapter.

Examples:

- email provider adapter
- WhatsApp provider adapter
- SMS provider adapter

Adapters should accept normalized send requests, not workflow config or raw master data.

## Workflow UI Scope

The first implementation phase is UI-first. The goal is to validate the use case and information architecture before building the full execution engine.

UI scope should cover:

- workflow list page
- create workflow page or wizard
- workflow details/edit page
- channel template selection and preview sections
- audience selector and recipient-mapping UI
- schedule configuration UI
- run-history and delivery status placeholders

The UI can use mock or stubbed actions in early iterations, but the screen structure should already reflect the final architecture.

## Workflow Screen Summary

The workflow screen should let the user configure the full sending setup in one coherent flow.

### A. Workflow Basics

Fields:

- workflow name
- status: draft, active, paused, archived
- description or notes
- selected statement template

The statement template selection is the root dependency for the rest of the workflow.

### B. Schedule

Fields:

- run mode: manual only or scheduled
- schedule type: daily, weekly, monthly, cron-like advanced mode later
- timezone
- start date
- optional end date
- next run preview

For the first UI pass, support manual mode plus a simple recurring schedule form.

### C. Audience Selector

Audience selection should be based on normalized master data.

The audience selector should handle three concerns.

1. Source
   Use master dataset from the selected statement template.

2. Eligibility
   Define which master records are included.

3. Recipient mapping
   Map delivery targets from master fields.

The first UI version should support:

- recipient source fixed to master dataset
- recipient key mapping, for example `master.customer_id` or `master.account_number`
- optional filters such as `send_statement = true`, `status = active`, or field not empty
- channel destination mapping from master fields

Examples:

- Email recipient path: `master.email`
- SMS recipient path: `master.phone`
- WhatsApp recipient path: `master.whatsapp_number`

This means yes, customer email, phone, and WhatsApp should be selectable directly from master data.

### D. Output Channels

Users should be able to enable one or more channels.

Each channel card should support:

- channel enabled toggle
- selected channel template
- recipient field mapping
- provider-specific options
- validation state

Recommended channels:

- Email
- WhatsApp
- SMS

Each enabled channel must reference a separate channel template.

### E. Channel Templates

Each channel uses a message template that consumes compiled statement output.

Suggested UI behavior:

- select existing channel template
- create new channel template later
- preview available variables
- preview rendered message using sample compiled output

Recommended variable roots for channel templates:

- `statement.*`
- `recipient.*`
- `master.*`
- `summary.*`
- `globals.*`
- `channelContext.*`

Do not expose full transaction arrays in the first UI unless there is a strong channel use case.

### F. Run Preview And History

Even in UI-first mode, reserve space for runtime visibility.

Recommended sections:

- estimated audience count
- last run status
- next run time
- recent runs table
- recent channel delivery results

These can start as placeholders if the backend is not ready yet.

## Create Workflow Flow

The create workflow flow should be a guided multi-step form or a single-page structured editor.

Recommended order:

1. Select statement template
2. Configure schedule
3. Configure audience selector
4. Configure recipient mappings
5. Enable output channels
6. Select channel templates
7. Review and save workflow

Recommended review section:

- selected statement template
- audience source and filters
- resolved recipient fields for each channel
- selected schedule
- enabled channels and templates
- validation summary

## Audience Selector Model

Audience selection should return configuration, not resolved recipients.

Suggested conceptual shape:

```ts
type WorkflowAudienceConfig = {
  recipientKeyPath: string;
  filters: Array<{
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'is_empty' | 'is_not_empty';
    value?: unknown;
  }>;
  channelTargets: {
    email?: { path: string };
    sms?: { path: string };
    whatsapp?: { path: string };
  };
};
```

For the first UI phase, keep filtering simple and use field pickers populated from validated master fields.

## Compiled Output Contract

The workflow engine should compile the statement once per recipient and produce a normalized execution result that all channels consume.

Suggested contract:

```ts
type StatementExecutionResult = {
  statement: {
    templateId: string;
    templateName: string;
    renderedHtml?: string;
    renderedText?: string;
    pdfFileId?: string;
    periodLabel?: string;
  };
  recipient: {
    recipientKey: string;
    name?: string;
    email?: string;
    phone?: string;
    whatsappPhone?: string;
  };
  master: Record<string, unknown>;
  summary: Record<string, unknown>;
  globals: Record<string, unknown>;
  channelContext: {
    downloadUrl?: string;
    portalUrl?: string;
    shortUrl?: string;
  };
};
```

This contract should be the only input used by channel-template rendering.

## Sending Process

The runtime sending process should work like this.

1. Trigger workflow by schedule or manual run.
2. Resolve eligible master records using audience selector config.
3. Resolve recipient destinations from mapped master fields.
4. Join transactions for each recipient using existing datasource key mapping.
5. Compile statement once for each recipient.
6. Produce compiled output and rendered artifacts such as PDF.
7. Render each enabled channel template using compiled output.
8. Send through the relevant channel adapter.
9. Store per-recipient and per-channel results.

This sequence should stay the same regardless of provider.

## Validation Rules

Validation should happen at three levels.

### Workflow Configuration Validation

- selected statement template exists
- selected schedule is valid
- recipient key path is valid
- channel target fields exist in master data
- selected channel templates exist
- required channel fields are present

### Channel Template Validation

- referenced variables exist in compiled output schema
- required provider parameters are configured
- message length or provider restrictions are respected where applicable

### Runtime Validation

- actual recipient channel field is present for that recipient
- compiled statement output is generated successfully
- provider accepts the final payload

## Recommended Data Model

These names are conceptual and do not need to match Prisma names exactly, but the model should separate configuration, execution, and delivery.

- `WorkflowDefinition`
- `WorkflowChannelBinding`
- `ChannelTemplate`
- `WorkflowRun`
- `WorkflowRunItem`
- `ChannelDeliveryAttempt`

Suggested meaning:

- `WorkflowDefinition`: user-authored schedule and audience config
- `WorkflowChannelBinding`: per-channel config under a workflow
- `ChannelTemplate`: message template for Email, WhatsApp, or SMS
- `WorkflowRun`: one workflow execution instance
- `WorkflowRunItem`: one recipient inside a run
- `ChannelDeliveryAttempt`: delivery attempt for one recipient and one channel

## UI-First Implementation Plan

Build the UI in thin vertical slices.

### Phase 1. Workflow List

Create a workflow list screen with:

- name
- template
- schedule summary
- enabled channels
- status
- next run
- last run

### Phase 2. Workflow Editor Shell

Create the workflow create/edit screen with sections for:

- basics
- schedule
- audience
- output channels
- review

At this stage, static or mocked data is acceptable.

### Phase 3. Audience Selector UI

Implement master-field driven selectors for:

- recipient key
- filters
- email path
- phone path
- WhatsApp path

Field lists should come from validated master-field metadata already available through statement-template datasource configuration.

### Phase 4. Channel Cards

Implement channel cards for Email, WhatsApp, and SMS with:

- enable toggle
- recipient mapping
- channel template selection
- validation summary

### Phase 5. Review And Placeholder Runtime Panels

Add:

- workflow summary panel
- audience estimate placeholder
- recent runs placeholder
- delivery result placeholder

### Phase 6. Functional Backend Integration

After the UI use case is validated:

- persist workflow definitions
- add manual run support
- add execution records
- add provider adapters
- add scheduler

## Practical UX Rules

- do not ask users to map recipient fields outside master data in the first version
- keep one recipient per master row in the first version
- keep manual run support before automated schedules if backend scope needs to stay small
- start with Email as the first fully working channel
- design channel cards so additional providers can be added without redesigning the workflow screen

## What The First UI Must Prove

Before functional code is built, the workflow UI should prove that a user can clearly understand and configure the following:

- which statement template is being used
- who the recipients are
- where each channel gets its destination field
- which message template each channel uses
- when the workflow runs
- what will happen during a run

If the UI makes those answers obvious, the functional implementation can follow the same structure.

## Current UI-First Module

The current repository implementation exposes a workflow module at `/workflows`.

This first UI pass includes:

- a workflow library summary table
- a builder covering basics, schedule, audience, channel mappings, and review
- placeholders for recent runs and delivery result visibility

The module intentionally uses mock runtime data and placeholder delivery stats until workflow persistence, schedulers, and provider adapters are implemented.

## Notes For Future AI Agents

When implementing workflow code:

- treat statement compilation as a separate concern from channel delivery
- resolve recipient addresses from master fields, but render channel messages from compiled output
- reuse normalized datasource metadata and validated master fields from the template system
- avoid coupling Email, WhatsApp, and SMS directly to datasource parsing logic
- keep workflow-definition UI, workflow execution, and provider adapters as separate modules