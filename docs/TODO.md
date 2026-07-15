# TODO

## 1. Workflow editor — node deletion & default draft friction

**Finding:** Node removal is inspector-only, not keyboard. `onNodesChange` handles select changes but there is no `onNodesDelete` / remove handling, so pressing Delete/Backspace on a selected canvas node does nothing. Users must select the node and click "Remove Node" in the inspector — discoverable, but not the reflex most React Flow users expect.

**Gap:** The default draft nudges users toward a broken state. New workflows start with email + SMS nodes carrying null templates, which hard-block save/run until a template is picked or the nodes are removed. Nothing tells the user "delete these to run statement-only" — they hit a validation error first and have to infer the fix.

**What we need to do:** Enable canvas-key deletion (add `onNodesDelete`) and/or guide users out of the broken default so a statement-only run isn't blocked by friction.

---

## 2. Statement template editor — image / asset handling

**Finding:** An image is `<Image src="..." />`. `src` is a free-form string passed straight to a plain browser `<img>` — the renderer never interpolates or resolves it. Resolution is entirely the browser's job against the app origin: `data:` URIs inline fine, absolute URLs are fetched (subject to CORS), `/logo.png` must physically exist in `public/`, and bare relative paths resolve against the editor URL. PDF generation is client-side (`html2pdf.js` → html2canvas + jsPDF) cloning the preview DOM, so an asset only lands in the PDF if the browser can already load it into a canvas.

**Gaps:**
- No asset ingestion in the editor — `src` is a manual text field; the existing file library (`FileNode` / `SelectFile`) is not selectable as an image source.
- The uploaded-file route can't back an `<img>`: `/files/[id]/download` forces `Content-Disposition: attachment`, requires auth + `filesDownload` policy, and would taint the html2canvas canvas → blank in PDF.
- Default `/logo.png` is a dead reference (no such file in `public/`).
- Dynamic/data-driven `src` unsupported: unlike every other value node, `Image.src` is not run through `resolvePath`/interpolation and is not validated, so `{{customer.photo}}` / `customer.signature` silently fail — per-customer images/signatures are impossible today.
- Cross-origin images without CORS taint the canvas and drop out of the PDF even when they show in the live preview.
- `<QR>` is a cosmetic fake (not a real encoder, won't scan); barcode does not exist as a tag at all.
- No server-side generation path — real workflow delivery only writes log rows and never renders a PDF, so nothing can resolve `storage/files` paths or embed asset bytes server-side.

**What we need to do:** Give assets a real resolution path — a chosen asset (FileNode id or logical ref) turned into something an `<img>` can consume, ideally inlined as a `data:` URI at render time (or an inline, correctly-scoped route). Run interpolation/validation on `Image.src` so data-driven images work like other fields. Decide whether QR/barcode need to be genuinely scannable, and whether generation should move server-side so it no longer depends on the browser session. (Specific decisions to be added below later.)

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
