# TODO

## 1. Report Studio — read-only users still see write controls

**Status:** Follow-up to the RBAC work (done). Report Studio is now gated on
`reports:view` / `reports:manage` / `reports:export`; server-side enforcement is
complete and verified. This item is the remaining **UI** gap only.

**Finding:** The editor renders Save, Generate PDF, and the file-tree create /
rename / delete controls unconditionally. A user holding only `reports:view` sees
every write control, and only discovers the denial when the action fails. The
mutation itself is correctly refused server-side, so this is a UX defect, not a
security hole.

**What we need to do:** Thread the caller's effective permissions from the page
into `ReportEditorClient` (e.g. a `canWrite` / `canExport` prop derived from the
session) and hide or disable the write and export affordances when absent.

**Related, app-wide:** there is no `error.tsx` boundary anywhere in `app/`, so a
`ForbiddenError` from any gated page renders Next's default 500 rather than a
"you don't have access" page. Report Studio matches the existing convention here
(`/files` behaves identically) — worth fixing once, globally, not per module.

**Also here:** the Library's new Export button and the `/report-studio/new`
screen are both `reports:manage` server-side but are not hidden from a
`reports:view` user, so they fall under the same fix.

## 1b. Report Studio — gallery covers never go stale

**Status:** Deferred by decision when import/export landed. Lazy generation is
implemented and considered good enough for now; caching/invalidation was
explicitly pushed to a later iteration.

**Finding:** `preview.png` is rendered on the first request that needs it and
then served from disk forever. Editing a report does not invalidate it, so the
Library card can show a cover that no longer matches the report. The only way to
refresh one today is to delete `preview.png` from the editor's file tree.

**What we need to do:** Decide an invalidation trigger. Candidates, roughly in
increasing cost: an explicit "Update preview" button in the editor; regenerate
after each successful `runReport()`; or a staleness check against a hash of the
definition (`ReportRun.definitionHash` already computes one — reuse it rather
than inventing a second). Also consider whether covers should be downscaled to a
real thumbnail; they are currently full page-size PNGs (~100KB).

---

# Report Studio

## RS-1. Editor shell restructure — primary navigation + persistent top action bar

**Finding:** The editor chrome mixes view-switching and document-actions in two places, with a duplicated control. The `w-11` activity rail (`ReportEditorClient.tsx`) holds an explorer toggle, a **Preview** button (Play icon), and a properties toggle. The main-column header (`h-11`) then repeats **Preview** alongside **Save** and **Generate PDF**, next to the report name. So Preview exists twice, and document-level actions are trapped inside the file-editor column instead of being global to the report.

**Target model — two nav levels, one persistent action bar:**

- **Primary navigation (Report Studio's own left rail).** Rename the current "activity rail" concept to **primary navigation**. It selects the *first-level view* rendered on the right and is specific to Report Studio. (The whole-app left sidebar is Legix's **secondary navigation**; keep the two clearly named and distinct.)
- **Primary nav is a view switcher, not an action bar.** Each item swaps the right-hand view:
  - **Template Editing** (files icon) — replaces the plain "Hide explorer" toggle. Selecting it renders the editing view = **file explorer + file tabs** as one group (explorer + code-editor tabs belong together).
  - **Preview** — the single Preview entry lives here; **remove the duplicate Preview button from the middle column (Customer Statement) header.**
  - **Settings** (new; placed right after the explorer/Template-Editing item) — opens the Settings view (see RS-1a).
  - Properties toggle stays as a panel toggle within the editing view.
- **Persistent top header (action bar).** Introduce a single top header spanning the editor. **Generate PDF** sits top-right; **Save** also moves here. These are **document-level actions independent of the selected primary view** — always present whether the user is in Template Editing, Preview, or Settings. This removes the redundancy and stops actions from being scoped to the file column.

**Design principle:** keep the shell **configurable and standard** — a primary sidebar that controls which first-level view renders, plus a persistent top action bar. Adding a new view later = adding a primary-nav item + its view, nothing else.

### RS-1a. Settings view

**What we need to do:** The **Settings** primary-nav item opens a dedicated settings view (not a modal-only affordance) where report-level generation options are configured. First known need: **PDF password / protection**. Still to define: the full set of settings (candidates — PDF open/permissions password, page format & margins defaults, pagination toggle wiring to `report.json`, output filename/folder, watermark). Decide the settings schema and where it persists (likely `report.json`).

## RS-2. Data integration design — executable report data (OPEN QUESTION, under discussion)

**Status:** Open — actively being brainstormed, no decision frozen yet. Captures the current direction for how real customer/transaction data reaches the report at generation time (Report Studio plan §5, previously deferred).

**Current direction (not final):** make each report a small, self-contained **executable project** — plain JS + JSON Schema + templates, **no TypeScript and no transpilation step**:

- **`data.js`** — plain JavaScript in the report folder exporting a function (e.g. `getData(ctx)`), executed **server-side** to produce the report's data object for one recipient. It replaces a declarative operator/mapping DSL: grouping, aggregation, running balances, and chart series are just plain JS.
- **`ctx` (the safe surface)** — the function does **not** get a raw DB client. It receives a curated, scoped context: `customerId`, `period {from,to}`, and a `ctx.query` API (`customer()`, `transactions({...})`, `balances()`) that is parameterized, customer-scoped, and period-bounded. Power comes from the function; safety comes from `ctx.query` being the only door to the database.
- **`schema.json`** — a **JSON Schema** that is the single source of truth for the required output shape. It does two jobs: (1) **runtime gate** — validate `data.js`'s returned object before rendering, so a bad/missing-data recipient is skipped cleanly instead of breaking the run; (2) **documentation** — the shape the template author binds against. Can be authored by hand or generated from a sample run and refined.
- **Design-time `data.json` stays** as a static sample for instant offline template preview; `data.js` is the real per-recipient path. The same `schema.json` validates both so they can't drift.

**Where things live:** shared engine (providers behind `ctx.query`, the executor, the validator, the pipeline runner) in `lib/report-studio/…` (server-only). Per-report `data.js` + `schema.json` sit in the report folder — but because `data.js` is executable and holds query logic, it must be **server-only and never statically served**; this is a reason to move report definitions to a server-only root as the module hardens.

**Guardrails to keep:** `ctx.query` is the only DB access; server-only execution with a timeout (and ideally a light sandbox, since AI generates first drafts); persist the returned data object with the generated artifact so PDFs are reproducible/auditable without re-running `data.js`.

**Open items to settle:** the exact `ctx` / `ctx.query` surface; JSON Schema authored-vs-generated workflow; charts (transform emits series data; template/Chromium renders); how `data.js` output feeds downstream communication (email/SMS) once the report-first pipeline replaces the existing workflow.

## RS-3. Typed file entities — creatable-type registry with per-type defaults

**Finding:** File creation is untyped and manual. The `+` / "New file" action (`FileTree.tsx`) opens a dialog that only asks for a free-form name + extension (e.g. "header.njk"); `createReportNode` writes an empty node. Nothing tells the author what *kinds* of files a report expects, and every new file starts blank — the author has to know the extension, the location, and the boilerplate by hand.

**What we need to do:** Define a **file-entity type registry** for Report Studio and drive creation from it. Clicking `+` should present the **set of things the author can create** — e.g. Stylesheet, `data.json`, `data.js`, `schema.json`, Nunjucks component (`.njk`), Image, etc. — rather than a bare name field. The list is **not fixed**; it's a registry that can grow/change as the module evolves.

Each entity type carries a **type-based configuration**, at minimum:
- default file name / extension (and any naming rules or singleton constraints, e.g. only one `data.js`),
- target location / allowed parent,
- **default content populated on creation** (starter boilerplate — a `.njk` scaffold, a valid empty `data.json`, a `schema.json` skeleton, a `data.js` with the `getData(ctx)` signature, etc.),
- optional post-create wiring (e.g. registering a new stylesheet in `report.json`).

**Design note:** this ties into RS-1 (Template Editing view) and RS-2 (the executable-report files). Keep the registry the single source for "what can exist in a report," so the create menu, the Properties panel (§8.1), and validation all read from one place.
