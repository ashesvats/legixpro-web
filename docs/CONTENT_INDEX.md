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
| `docs/REPORT_STUDIO_ARCHITECTURE.md` | Implemented Report Studio architecture: system boundaries, manifests, authoring and preview, durable `runReport()` execution, output storage, ReportRun persistence, hooks, APIs, security, testing, and extension points |
| `docs/REPORT_STUDIO_PLAN.md` | Historical Report Studio decisions, phased implementation plan, frozen scope, and deferred work |
| `docs/CREATE_REPORT_INSTRUCTION.md` | Reusable LLM instruction for generating Report Studio folders, including Chart.js, styling, components, and sample-data rules |
| `docs/TODO.md` | Shared categorized backlog for future iterations |
| `docs/TODO-auth-rbac-followups.md` | Existing auth/RBAC follow-up list |
| `docs/USER_MANAGMENT.md` | User management domain, lifecycle, roles, audit logging, notifications |

## Agent Rules For TODO Tracking

- Add a task to `docs/TODO.md` when the work is useful but out of scope for the current change.
- Group tasks under the closest matching domain section.
- Keep each TODO actionable and short.
- Mark status explicitly so the next iteration can triage quickly.
- Do not create feature-specific TODO files unless there is a strong reason; prefer central tracking in `docs/TODO.md`.
