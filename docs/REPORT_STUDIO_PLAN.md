# Report Studio — Architecture Plan (Frozen)

Status: **Phase 2 runtime implemented** — authoring, preview, durable PDF runs,
artifact storage, lifecycle audit, and authenticated download are integrated.
Deferred items (§5 generation-time data mapping, richer preview) remain open.
Scope: **Report Studio** — a new, files-based report authoring + PDF generation
system with its own editor. This is a clean-slate module and intentionally does
**not** reuse the current report/template editor, which is left in place untouched.

Key code: contract `lib/report-studio/contract.ts`; storage/actions
`lib/report-studio/{paths,fs-service,manifest,library}.ts` +
`app/(protected)/report-studio/actions.ts`; render/PDF
`lib/report-studio/render/*` + `lib/report-studio/pdf/*` +
`app/api/report-studio/[reportId]/{preview,pdf,runs}/route.ts` plus
`app/api/report-runs/[runId]/pdf/route.ts`; run orchestration
`lib/report-studio/run/*`; editor UI
`app/(protected)/report-studio/*` + `components/report-studio/*`; seed report
`public/reports/customer-statement/`.

---

## 0. Module identity & navigation

- **Module name:** Report Studio.
- **Top-level navigation item:** `Report Studio` (a new entry; the existing
  reporting system is left as-is and not replaced in the nav).
- **Routes:**
  - `/report-studio` → **Library** — list of report folders + "New report".
  - `/report-studio/[reportId]` → **Editor** — the authoring workspace.

---

## 1. Goals

- A **files-based** report system: each report is a folder of real files.
- A **core editor** to view and edit HTML, CSS, JS, JSON, and images with syntax
  highlighting, tabs, and saved/unsaved status.
- **Nunjucks** templating with reusable components and a single main render file.
- **PDF generation** using a CSS Paged Media engine so page numbers live in CSS.
- **Configurable pagination** — per report, the author can turn pagination on/off.
- A flexible **data-binding** model that attaches real customer and transaction
  data without exporting raw tables.

Non-goals for this phase: multi-tenancy, concurrency handling, and full
paginated WYSIWYG preview (see §9).

---

## 2. Deployment assumptions

- The app runs **on a bank's private server** with a normal persistent
  filesystem. No container/serverless constraints to design around.
- **Single-tenant.** Multi-tenant scoping is deliberately left out now but the
  folder layout keeps the door open for it later.
- **No concurrent editing.** Only one actor edits a report at a time. When AI is
  introduced it will typically generate the *first* version of a template.
  Locking/conflict handling is out of scope for now.

---

## 3. Storage — real filesystem under `public/`

Reports live in a `reports/` folder inside the **public** directory. Each report
is its own folder and contains all of its files.

```
public/reports/<report-id>/
  report.json            ← report manifest / config (see §6)
  main.njk               ← render root (Nunjucks entry file)
  components/            ← reusable, parameterized partials
    header.njk
    footer.njk
    transaction-table.njk
  styles/
    main.css             ← optional shared stylesheet
  data.json              ← design-time data the template binds to (see §5)
  assets/                ← images / logos
```

- The editor and (later) AI agents both read/write these as **real files** — same
  surface for both.
- `main.njk` is the entry point for rendering. Components are pulled in via
  Nunjucks `include` / `import` / macros.
- `styles/main.css` is optional; when present it is injected at render time.

---

## 4. Templating — Nunjucks

- **Entry:** `main.njk`.
- **Components:** `include` for simple partials; **macros** for parameterized
  components (e.g. a transaction row); `extends`/`block` for shared page layout.
- **Formatting:** a project-provided set of Nunjucks **filters** (currency, date,
  running balance, etc.) so authors format values without inline logic.
- **Trust model:** authors are internal staff and AI agents, so full Nunjucks
  power is allowed (no sandbox required in this phase).

---

## 5. Data integration — `data.json` only (design-time)

**Frozen scope for this phase:** a report has a single `data.json` that is used
**while designing** the report. The template (`main.njk` + components) is authored
and previewed entirely against `data.json`. The editor is fully decoupled from the
main system — it knows nothing about customers, transactions, or the database.

- One `data.json` per report = the single data object the template binds to.
- The author designs and previews against it; that is the whole data story for now.
- `data.json` doubles as the **shape contract** for the report.

**Deferred (explicitly out of scope now):** actual PDF-generation-time data
mapping — i.e. how real customer/transaction data is fetched and mapped into the
`data.json` shape at generation. This will be designed in a later phase (candidate
approaches discussed: a small set of fixed, system-owned data providers per master
table whose snapshot produces `data.json`, with derived/formatting logic living in
Nunjucks filters/macros). Not decided or built now.

---

## 6. Report manifest — `report.json`

Central per-report config. Drives rendering and pagination. Data mapping is **not**
part of the manifest in this phase (see §5). Illustrative shape (final field names
to be settled at implementation):

```
{
  "id": "customer-statement",
  "name": "Customer Statement",
  "main": "main.njk",
  "styles": "styles/main.css",
  "data": "data.json",
  "pagination": {
    "enabled": true,
    "format": "A4",
    "margins": "20mm",
    "footer": "Page {page} of {pages}"
  }
}
```

---

## 7. Rendering pipeline (PDF generation)

**This phase:** rendering uses the report's own `data.json` (no live data mapping).

```
render(reportId)
  → load report.json
  → Nunjucks render main.njk + components + data.json → HTML
  → inject styles/main.css
  → if pagination.enabled: run CSS Paged Media engine (Paged.js)
       → @page rules, counter(page) / counter(pages), running headers/footers
  → headless Chromium → PDF
```

**Later phase:** replace `data.json` with real, mapped data at generation time
(see §5, deferred). The rest of the pipeline stays the same.

- **Pagination configurable:**
  - `enabled: true` → Paged Media engine runs; page numbers and running
    headers/footers come from the author's `@page` CSS. The manifest also exposes
    common toggles (format, margins, default footer) so a non-CSS author still
    gets pagination without hand-writing `@page` rules.
  - `enabled: false` → skip the paged layer; straight Chromium print, single flow,
    no page counters.

---

## 8. Editor — core foundation (this phase)

The editor built now is intentionally **core / format-agnostic**. Richer authoring
affordances are layered on later without changing the core.

In scope now:
- **Files list / tree** with add, rename, delete for both **files and folders**.
- **Tabbed viewer** — multiple files open in tabs.
- **Syntax highlighting & formatting** for HTML, CSS, JS, JSON.
- **Image files** open in a preview pane (not a text editor).
- **Saved / unsaved (dirty) status** shown per file/tab; saving writes straight
  to the real filesystem.
- A **file-type-aware Properties panel** (see §8.1).
- A **simple, fast preview** of the report (see §9).

Deferred (built on top later):
- "Insert component" buttons and a **component gallery** (pick header, footer,
  and other components).
- Form-driven pagination configuration.
- Other format-specific authoring UI.

### 8.1 File-type-aware Properties panel

The editor shows a **Properties panel** whose contents depend on the **type of the
selected file**. Each file type maps to its own set of properties. The panel is a
core concept; the exact property fields per type are finalized at implementation.
Initial types and illustrative properties:

- **PDF file** — page/output properties, e.g. page size/format, orientation,
  margins, and the **pagination toggle** (ties into `report.json` `pagination`).
- **Image file** — read-only metadata (dimensions, file size, format) plus author
  fields where relevant (e.g. alt text, display width).
- **JSON file** (incl. `data.json`) — validity status, formatting/prettify action,
  and a structural view (top-level keys) to help authors see the data shape.
- **Template files (`.njk`) / CSS** — basic file properties for now; richer
  authoring properties are deferred.

The properties panel is **contextual** (updates as the selected file/tab changes)
and its per-type property schema is one of the open items in §11.

---

## 9. Preview strategy (phased)

- **Now:** a **simple, fast preview** — render the report HTML against the report's
  `data.json` without running the full paginated engine, so authors get a quick
  understanding of the design. Actual pagination is applied at real PDF
  **generation** time.
- **Later:** a higher-fidelity paginated (WYSIWYG) preview that runs the Paged
  Media engine in the editor.

---

## 10. Frozen decisions summary

| Area | Decision |
| --- | --- |
| Templating | **Nunjucks** (macros = components, filters = formatting, trusted authors) |
| Storage | **Real filesystem**, `public/reports/<report-id>/`, one folder per report |
| Render entry | `main.njk` |
| Styling | Optional `styles/main.css`, injected at render |
| PDF engine | Headless Chromium + **CSS Paged Media (Paged.js)** |
| Page numbers | Author's `@page` CSS via counters; manifest toggles for non-CSS authors |
| Pagination | **Configurable per report** in `report.json` (`pagination.enabled`) |
| Data | **`data.json` only**, used while designing; generation-time data mapping **deferred** |
| Preview | Simple/fast now (against `data.json`); paginated WYSIWYG later |
| Editor | Core now (tree, tabs, highlighting, dirty status, image preview, file-type Properties panel); component gallery / insert UI later |
| Multi-tenancy | Out of scope now; folder layout leaves room for it |
| Concurrency | Out of scope; single editor at a time |

---

## 10.1 Durable report execution

`runReport()` in `lib/report-studio/run/run-report.ts` is the central runtime
boundary. `generateReportPdf()` remains the low-level renderer and returns PDF
bytes. The runner owns lifecycle audit, data resolution, artifact persistence,
metadata, hooks, and compensation:

```
create RUNNING audit row
  → load manifest
  → use supplied resolved data or load data.json
  → generate PDF bytes once
  → parse PDF page count
  → write a same-directory temporary file
  → atomically publish a non-overwriting artifact
  → finalize the audit row as SUCCEEDED
```

Caller input/provenance (`requestInput`) and resolved template data (`data`) are
separate inputs. This allows a later provider to accept IDs/filter parameters,
resolve them to a render snapshot, and call the same runner without changing
rendering, storage, or auditing.

### Manifest output contract

Reports may add this backward-compatible block; missing blocks receive the same
secure defaults:

```json
{
  "output": {
    "directory": "reports",
    "fileNameTemplate": "{reportId}-{timestamp}-{runId}.pdf",
    "collision": "suffix"
  }
}
```

- The application-owned physical root is exactly `public/PDF` for this phase.
- `directory` is POSIX and relative to that root. Absolute paths, drive paths,
  backslashes, unsafe segments, and traversal are rejected. Every persisted
  path is re-resolved with a containment check before download or deletion.
- Supported filename tokens are `{reportId}`, `{runId}`, `{date}`, `{time}`, and
  `{timestamp}`. Date/time tokens use the server's local timezone. This is a
  fixed token language, not Nunjucks or JavaScript.
- `.pdf` is enforced. Unsafe filename punctuation is normalized; path
  separators, traversal, reserved names, empty names, and excessive lengths are
  rejected.
- Collision handling is always `suffix`: `name.pdf`, `name-1.pdf`, and so on.
  Existing output is never overwritten, including concurrent publication.

`public/PDF` is ignored by Git. Because the chosen physical root is under
`public`, Next.js can technically serve a known artifact URL. The application
does not expose the server absolute path to clients and uses the authenticated
download route as its supported interface. `/PDF/*` also has the existing
session-cookie middleware gate; the download API performs the stronger
`reports:export` / `reports:manage` authorization check. Moving the root outside
`public` later will make the API the only possible byte path.

### Result and audit contract

The internal discriminated result is always `SUCCEEDED` or `FAILED` and includes
run/report IDs, timestamps, duration, warnings, and a structured error stage.
Success includes absolute server path, output-root-relative storage path,
directory, filename, generated/static path, authenticated download path, MIME
type, byte size, SHA-256 checksum, and PDF-parser-derived page count. API DTOs
remove `absolutePath`.

`ReportRun` records `RUNNING`, `SUCCEEDED`, or `FAILED`, actor, original request
input, resolved data snapshot, manifest snapshot/hash, queryable artifact
metadata, warnings/errors, and timing. It stores only the path relative to
`public/PDF`, never an absolute server path.

Lifecycle extensions implement `onRunStarted`, `onRunSucceeded`, and
`onRunFailed` and declare whether they are critical. The database recorder is
always installed and critical, so render/storage failures are also audited. If
the PDF has been published but final database persistence fails, the run is
`FAILED`, the artifact is removed as compensation, and cleanup failure is added
as a warning without hiding the original persistence error. A filesystem and
Database transactions are intentionally not presented as one transaction.

### Runtime API

- `POST /api/report-studio/[reportId]/runs` accepts optional `data` and
  `requestInput`, executes once, and returns the browser-safe run result.
- `GET /api/report-runs/[runId]/pdf` verifies export/manage access, re-resolves
  the persisted path under `public/PDF`, and streams the successful artifact.
- The legacy `POST /api/report-studio/[reportId]/pdf` remains compatible but now
  delegates to `runReport()` and streams its persisted result.
- The Report Studio PDF viewer uses the run endpoint followed by the download
  route, so it does not generate the same PDF twice.

---

## 11. Open items to settle at implementation start

These do not block the design but should be decided before building:

1. **Editor library** — Monaco vs. CodeMirror 6 for the core editor.
2. **Properties panel schema** — finalize the property fields per file type
   (PDF, image, JSON, template/CSS) for the §8.1 panel.
3. **`report.json` field names** — finalize the manifest schema.
4. **Nunjucks filter library** — the initial set of formatting filters to ship.
5. **Report id / path safety** — validate ids and prevent `include` paths from
   escaping a report folder (cheap to add now, useful if multi-tenant later).
6. **Deferred: generation-time data mapping** — design how real customer/
   transaction data maps into the `data.json` shape (see §5). Not part of this
   phase.

---

## 12. Implementation order & subagent handoff

This build is handed off to **Sonnet 5 subagents**. Work is split into three
packages by dependency. All implementation subagents run on the **Sonnet 5**
model.

### Phase 0 — Shared contract (orchestrator, before subagents)
Freeze the shared TypeScript types + Zod schemas that every package depends on:
- `report.json` manifest type/schema (see §6).
- File-node and file-tree types (path, kind: file/folder, dirty state).
- File-type enum (njk, css, js, json, image, pdf, other) used by the editor and
  the Properties panel.
- API request/response shapes for the filesystem service.

This contract unblocks WP2 and WP3 so they do not have to wait for WP1's full
implementation.

### WP1 — Foundation & storage  *(Sonnet 5 · runs first)*
- Folder model under `public/reports/<reportId>/` (layout per §3).
- Filesystem service: read tree, read file, write file, create / rename / delete
  for **both files and folders**, with a **path-safety guard** (no escaping a
  report folder).
- `report.json` manifest read/write + validation; `data.json` read/write.
- Server actions / route handlers exposing the above to the client.
- **Done when:** a report's files can be fully CRUD'd through the API and the
  manifest validates against the schema.

### WP2 — Render & PDF pipeline  *(Sonnet 5 · parallel after Phase 0 contract)*
- Nunjucks environment with a loader scoped to the report folder
  (includes / imports / macros).
- **Filter library** for formatting (currency, date, running balance, number).
- Render `main.njk` + `data.json` → HTML; inject `styles/main.css`.
- **Paged.js** + headless Chromium → PDF, honoring `report.json.pagination`
  (page format, margins, footer, counters); page numbers via `@page` CSS.
- **Fast unpaginated HTML preview** endpoint for the editor (§9).
- **Done when:** a report folder produces both a fast HTML preview and a
  paginated PDF with working page numbers.

### WP3 — Editor UI  *(Sonnet 5 · parallel after Phase 0 contract)*
- Navigation entry + Library page + Editor route (§0).
- Layout shell: activity rail, explorer, tabs, editor, Properties panel, status
  bar (per the approved mockup).
- Editor component (Monaco or CodeMirror — decide per §11) with HTML/CSS/JS/JSON
  highlighting; **tabs with saved/unsaved status + save**; file-tree CRUD wired
  to WP1; **image files open in a preview pane**.
- **File-type-aware Properties panel** with variants for `.njk`, JSON, image,
  and PDF (§8.1).
- Preview pane wired to WP2's preview endpoint; "Generate PDF" action wired to
  WP2's PDF endpoint.
- **Done when:** the full author → preview → PDF loop works in the browser.

### Sequencing
```
Phase 0 (contract)
      │
      ▼
    WP1 (foundation) ──► API + storage live
      │
      ├──────────────► WP2 (render/PDF)   ┐
      └──────────────► WP3 (editor UI)    ┘  run in parallel
                              │
                              ▼
                      Final integration pass
```
WP1 is the hard dependency. WP2 and WP3 depend only on the Phase 0 **contract**,
so they proceed in parallel with WP1's implementation and integrate at the end.
