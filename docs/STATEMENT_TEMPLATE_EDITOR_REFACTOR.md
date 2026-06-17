# Statement Template Editor Refactor

This document defines the target design for the next refactor of the statement template editor.

It intentionally looks beyond the current implementation. The goal is to make statement templates reusable not only as printable layouts, but also as workflow-ready configuration artifacts that can integrate with customer master data, transaction master data, audience definitions, and downstream communication modules.

This document should be used as the product and architecture reference for editor refactoring work.

## Core Direction

The statement template must become a combination of:

- visual layout definition
- explicit data contract
- explicit audience and filter mapping
- workflow and runtime metadata

The template should no longer be treated as only a DSL document plus preview JSON. Instead, it should become a structured template definition with a visual authoring surface on top.

## Goals

- allow authors to design the printable statement layout
- allow authors to insert customer and transaction variables directly from master-data-backed catalogs
- treat the transaction table as a first-class statement component bound only to transactions
- allow a statement template to declare which customer audience and transaction scope it is meant to run against
- prepare the template so a future workflow module can execute it without needing to infer business intent from layout DSL alone
- keep workflow-related metadata in the template now, even if workflow execution is implemented later

## Non-Goals

- implementing the workflow engine in this phase
- implementing delivery orchestration in this phase
- replacing master-data modules for Customers or Transactions
- introducing arbitrary scripting inside templates

## Design Principles

- keep rendering concerns separate from audience selection concerns
- keep audience selection separate from workflow execution
- let the template declare requirements explicitly instead of relying on implicit conventions
- prefer references to reusable master-data filters over embedding raw query logic inside the DSL
- keep the transaction table constrained to the transactions collection
- allow the workflow module to consume the template definition directly later

## Target Template Model

The target statement template should be modeled as four coordinated layers.

### 1. Presentation

This layer defines how the statement looks.

It includes:

- page layout
- typography and spacing
- sections, headers, footers, grids, and rows
- customer-bound fields
- transaction-bound fields
- transaction table sections
- conditional display blocks
- summaries and totals

This layer answers:

How should the statement render?

### 2. Data Contract

This layer defines what data the template expects.

It should explicitly declare:

- the root objects available to the template
- which customer fields are required or optional
- which transaction fields are required or optional
- whether transactions are required, optional, empty-allowed, or summary-only
- whether statement-period input is required
- which components depend on which datasets

This layer answers:

What data shape must exist for this template to render safely?

### 3. Audience Scope

This layer defines which master-data records should feed the template.

It should support:

- reference to a saved customer filter
- reference to a saved transaction filter
- optional template-owned audience constraints
- optional statement-period rules
- an explicit join rule between customer and transaction records

This layer answers:

For whom and for which transactions is this template intended?

### 4. Workflow and Runtime Metadata

This layer prepares the template for downstream execution and delivery.

It should support:

- PDF password strategy
- storage folder strategy
- output artifact declarations
- supported delivery channels
- communication-template bindings
- runtime inputs expected from a workflow run
- compatibility checks for future workflow execution

This layer answers:

How should a workflow consume and operationalize this template?

## Editor Tabs And Sections

The refactored editor should no longer feel like only a DSL code editor with preview. It should behave like a structured template builder with coordinated tabs or sections.

Recommended top-level editor tabs:

### Layout

Purpose:

- author the visual statement layout
- edit the statement DSL or visual block representation
- insert fields, sections, rows, grids, images, conditions, summaries, and transaction tables

Recommended capabilities:

- DSL editor and/or visual layout builder
- insert menu with statement components
- customer variable picker
- transaction variable picker
- transaction table insertion
- component property editing
- live preview

### Data Contract

Purpose:

- declare the formal data requirements of the template

Recommended capabilities:

- root contract view showing `customer` and `transactions`
- required customer field list
- required transaction field list
- optional field list
- transaction requirements
- statement-period requirement settings
- empty-state policy for missing transactions
- validation summary showing whether the current layout references undeclared fields

### Audience

Purpose:

- map the template to reusable master-data filters and scope rules

Recommended capabilities:

- select a saved customer filter
- select a saved transaction filter
- show customer and transaction counts for selected filters
- define whether the template requires a transaction filter, customer filter, or both
- define join behavior between customer and transactions
- define statement-period rule such as monthly, custom date range, or workflow-provided
- preview sample audience resolution

### Runtime

Purpose:

- define output and generation behavior needed when the template is executed

Recommended capabilities:

- PDF password template
- storage folder template
- PDF generation profile
- artifact declarations such as PDF or summary JSON
- runtime input requirements
- data-availability preconditions

### Workflow Compatibility

Purpose:

- capture future workflow-facing metadata even before workflow execution is implemented

Recommended capabilities:

- supported delivery channels
- compatible communication template bindings
- downstream artifact references
- required workflow variables
- execution readiness checklist

### Preview And Validation

Purpose:

- allow users to verify the template against realistic sample data and audience mappings

Recommended capabilities:

- sample customer selection
- sample transaction filter selection
- statement-period input for preview
- validation output grouped by layout, data contract, audience scope, and runtime readiness

## Insert Menu Model

The insert experience should be split into three categories.

### Statement Components

- text
- field
- summary item
- condition block
- section
- grid
- row
- image
- QR or barcode
- transaction table
- page break

### Customer Variables

Examples:

- `customer.uid`
- `customer.fullName`
- `customer.email`
- `customer.mobile`

### Transaction Variables

Examples:

- `transactions.0.transactionDate`
- `transactions.0.description`
- `transactions.0.referenceNumber`

Inside transaction table and loop contexts, the editor may also expose row-local transaction fields.

### Workflow Variables

These are not required for immediate delivery, but the refactor should keep space for them.

Examples:

- `statement.period.from`
- `statement.period.to`
- `statement.generatedAt`
- `workflow.runId`
- `artifact.statementPdfUrl`

## Transaction Table Component

The transaction table should become a first-class editor component.

It should not be treated as a generic table.

Required behavior:

- may bind only to the transactions collection
- may expose only transaction fields in column mapping
- may support row-local transaction field references inside columns
- may support empty-state rendering
- may support summary and totals rows in later phases
- must validate that its source remains the canonical transaction dataset

This component should be presented in the editor as:

- Transaction Table

not as:

- Generic Table

## Ideal JSON Schema

The exact persistence structure may evolve, but the editor refactor should target a JSON model with explicit sections rather than a flat source-plus-sample-data shape.

Illustrative target shape:

```json
{
  "id": "template_x",
  "name": "Monthly Retail Statement",
  "version": 1,
  "presentation": {
    "dsl": "<Page id=\"statement-page-1\">...</Page>"
  },
  "dataContract": {
    "root": {
      "customer": "single",
      "transactions": "collection"
    },
    "customerFields": {
      "required": ["uid", "fullName", "email"],
      "optional": ["mobile", "whatsapp"]
    },
    "transactionFields": {
      "required": ["transactionDate", "description", "referenceNumber"],
      "optional": []
    },
    "transactionUsage": {
      "mode": "required",
      "emptyState": "render_empty_table"
    },
    "statementPeriod": {
      "required": true,
      "mode": "date_range"
    },
    "components": {
      "transactionTable": {
        "source": "transactions",
        "allowed": true
      }
    }
  },
  "audienceScope": {
    "customerFilterRef": "customer_filter_id",
    "transactionFilterRef": "transaction_filter_id",
    "joinRule": {
      "customerField": "uid",
      "transactionField": "customerUid"
    },
    "statementPeriodRule": {
      "type": "workflow_input",
      "mode": "date_range"
    },
    "eligibilityRules": []
  },
  "runtime": {
    "pdfPasswordTemplate": "{{customer.uid}}",
    "storageFolderTemplate": "/statements/{{customer.uid}}",
    "pdfOption": "standard",
    "requiredInputs": [
      "statement.period.from",
      "statement.period.to"
    ],
    "artifacts": [
      "pdf"
    ]
  },
  "workflowCompatibility": {
    "deliveryChannels": ["email", "sms", "whatsapp"],
    "communicationTemplateBindings": {
      "email": "email_template_id",
      "sms": null,
      "whatsapp": null
    },
    "outputVariables": [
      "artifact.statementPdfUrl"
    ]
  },
  "preview": {
    "sampleCustomerId": "customer_x",
    "sampleTransactionFilterId": "transaction_filter_x",
    "sampleStatementPeriod": {
      "from": "2026-01-01",
      "to": "2026-01-31"
    }
  }
}
```

## JSON Section Semantics

### `presentation`

Stores the visual authoring source of truth.

Minimum expectation:

- DSL source

Possible future expansion:

- visual block tree
- normalized AST snapshot
- editor-specific layout metadata

### `dataContract`

Stores the declared input expectations for safe rendering and validation.

Expected responsibilities:

- root data types
- required fields
- optional fields
- transaction usage rules
- statement period requirements
- component-to-dataset constraints

### `audienceScope`

Stores how the template maps to reusable master-data selection.

Expected responsibilities:

- customer filter reference
- transaction filter reference
- join rule
- statement period sourcing rule
- optional eligibility rules

### `runtime`

Stores execution metadata for document generation.

Expected responsibilities:

- password interpolation rule
- storage destination rule
- generation profile
- required runtime inputs
- artifact declarations

### `workflowCompatibility`

Stores future workflow-facing metadata.

Expected responsibilities:

- supported delivery channels
- communication-template bindings
- output variables exposed to later workflow nodes
- readiness and compatibility hints

### `preview`

Stores editor preview configuration rather than production execution logic.

Expected responsibilities:

- sample customer selection
- sample transaction scope selection
- sample statement period

## Relationship To Master Data

The template editor should integrate with master data through references and field catalogs, not by duplicating master data logic.

### Customer Integration

The template should consume:

- customer field catalog for variable insertion
- customer filters for audience mapping
- sample customer records for preview

### Transaction Integration

The template should consume:

- transaction field catalog for variable insertion
- transaction filters for audience mapping
- transaction rows for preview and table rendering

### Audience Integration Rule

The statement template should not define low-level query logic inline.

Instead, it should:

- reference saved customer filters
- reference saved transaction filters
- optionally add template-owned scope metadata around those references

This preserves reuse and keeps audience definitions aligned with the Customers and Transactions master modules.

## Validation Model

Validation should be grouped into four categories.

### Layout Validation

- invalid DSL structure
- unsupported components
- invalid transaction table structure
- preview rendering failures

### Data Contract Validation

- referenced fields missing from declared contract
- required fields absent from preview data
- invalid transaction usage mode
- invalid statement-period configuration

### Audience Validation

- missing customer filter reference when required
- missing transaction filter reference when required
- invalid join rule
- incompatible filter selections

### Runtime And Workflow Validation

- invalid password template variables
- invalid storage folder template variables
- unsupported artifact declarations
- missing workflow-required inputs
- incompatible communication bindings

## Workflow Execution Flow End-To-End

The workflow module is not part of this refactor, but the statement template editor must be shaped so this future flow becomes straightforward.

Target future execution flow:

1. A workflow selects a statement template.
2. The workflow reads the template data contract.
3. The workflow validates that required runtime inputs are available.
4. The workflow resolves the audience using `audienceScope`.
5. The workflow loads matching customers.
6. The workflow loads matching transactions for each customer using the transaction scope and join rule.
7. The workflow injects runtime variables such as statement period and generation timestamp.
8. The renderer executes the `presentation` layer using the resolved customer, transactions, and runtime values.
9. The system generates declared artifacts such as the statement PDF.
10. The system persists artifacts using runtime storage rules.
11. The workflow exposes output variables such as generated file references to downstream communication nodes.
12. Email, SMS, WhatsApp, or other delivery steps consume those outputs later.

## Refactor Implications For The Editor

The editor refactor should treat the template as a structured document, not just a text source with helper settings.

Recommended implementation direction:

- keep the layout DSL, but nest it under a richer template definition model
- move template-level settings into explicit runtime metadata
- add audience and data-contract editing surfaces as first-class tabs
- keep preview configuration separate from production runtime metadata
- prepare persistence for filter references and workflow compatibility metadata now

## Migration Direction

Existing templates are currently simpler and should be migrated forward into the new structure with sensible defaults.

Minimum migration expectations:

- existing `source` becomes `presentation.dsl`
- existing sample `dataSource` informs preview defaults
- existing settings such as PDF password, storage folder, and PDF option move into `runtime`
- existing templates default to no audience mapping until explicitly configured
- existing templates default to no workflow bindings until explicitly configured

## Suggested Rollout Order

1. Introduce the richer template definition model.
2. Refactor persistence and editor state around structured template sections.
3. Add Layout, Data Contract, Audience, Runtime, and Workflow Compatibility tabs.
4. Add variable pickers for customer and transaction fields.
5. Add the first-class Transaction Table component.
6. Add customer-filter and transaction-filter mapping UI.
7. Add validation across all template sections.
8. Keep workflow execution out of scope for this phase, but preserve all metadata needed for it.

## References

- `docs/TEMPLATE.md`
- `docs/TEMPLATE_EDITOR.md`
- `docs/CUSTOMERS.md`
- `docs/TRANSACTIONS.md`
- `docs/EMAIL_TEMPLATE.md`
- `docs/COMMUNICATION_TEMPLATE.md`
