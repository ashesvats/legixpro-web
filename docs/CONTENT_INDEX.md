## Full File Index

| File | When to use |
| --- | --- |
| `docs/CUSTOMER.md` | Customer module overview, persistence, labels, indexed search, CSV import, and UI behavior |
| `docs/CUSTOMERS.md` | Customer module architecture, labels, indexed search, CSV import, and page behavior |
| `docs/TRANSACTIONS.md` | Transactions master module, schema, customer UID linkage, and page behavior |
| `docs/AUTHENTICATION.md` | Authentication, session, middleware, RBAC, permission model, login/logout, auth helpers |
| `docs/APP_CUSTOMIZATION.md` | Forward Deployed Engineer ownership model, `config/template-fields.ts` field catalogue, per-bank CSV ingestion guidance |
| `docs/EMAIL_TEMPLATE.md` | MJML email template module, database persistence, customer-variable substitution, and render method |
| `docs/COMMUNICATION_TEMPLATE.md` | Cross-channel communication template modules for Email, WhatsApp, and SMS with shared customer mapping |
| `docs/DESIGN.md` | Product or UI design guidance once populated; currently a placeholder |
| `docs/FILES_STORAGE.md` | File storage architecture, file ACL, file services, upload/download behavior |
| `docs/TEMPLATE.md` | High-level template authoring, features, tags, schema summary, version flow |
| `docs/TEMPLATE_EDITOR.md` | Template editor internals, AST, parser pipeline, rendering integration |
| `docs/STATEMENT_TEMPLATE_EDITOR_REFACTOR.md` | Target refactor design for statement templates as layout, data contract, audience mapping, and workflow-ready metadata |
| `docs/WORKFLOW_NODE_EDITOR_GOAL.md` | Goal document and ordered implementation checklist for workflow JSON, node-based editor, dry runner, and future live execution |
| `docs/WORKFLOW_TYPED_NODE_VALIDATION_PLAN.md` | Plan for typed workflow node IO validation, channel-specific communication nodes, migration, and publish-time compatibility checks |
| `docs/WORKFLOWS.md` | Workflow module ownership split, semantic JSON schema, React Flow editor boundary, lifecycle, validation, and persistence |
| `docs/DEMO_PLAN.md` | Demo readiness plan for statement templates, CSV data preparation, workflow dry runs, reports, scheduling boundaries, and gaps |
| `docs/PHASE_2_IMPLEMENTATION_PLAN.md` | Phase 2 implementation handoff for transaction CSV import, account-type scope, scheduler choices, tests, and live-provider boundaries |
| `docs/TEMPLATE_EDITOR_ADVANCE.md` | Advanced DSL or editor-extension work such as new tags, formatters, parser changes |
| `docs/COMPONENT_ATTRIBUTES_EDITOR.md` | Detailed plan and implementation guide for component selection and the visual attributes editor UI |
| `docs/REPORT_STUDIO_PLAN.md` | Frozen architecture plan for **Report Studio**: files-based, folder-per-report storage, Nunjucks templating, Paged.js PDF/page numbers, `data.json` design-time data, the core editor with file-type-aware properties panel, and the Sonnet 5 subagent implementation plan |
| `docs/TODO.md` | Shared categorized backlog for future iterations |
| `docs/TODO-auth-rbac-followups.md` | Existing auth/RBAC follow-up list |
| `docs/USER_MANAGMENT.md` | User management domain, lifecycle, roles, audit logging, notifications |

## Agent Rules For TODO Tracking

- Add a task to `docs/TODO.md` when the work is useful but out of scope for the current change.
- Group tasks under the closest matching domain section.
- Keep each TODO actionable and short.
- Mark status explicitly so the next iteration can triage quickly.
- Do not create feature-specific TODO files unless there is a strong reason; prefer central tracking in `docs/TODO.md`.
