# Report Studio Architecture

## Purpose and status

Report Studio is the files-based report authoring and PDF execution module. It
allows an authorized user to edit a report definition, preview it with sample
data, execute a durable PDF run, and retrieve the generated artifact.

This document describes the implemented architecture. Historical decisions,
phased delivery notes, and deferred product ideas remain in
`docs/REPORT_STUDIO_PLAN.md` and `docs/TODO.md`.

## System boundaries

Report Studio is divided into five layers:

1. **Authoring** — the protected library and editor UI manage files belonging to
   a report definition.
2. **Definition storage** — report manifests, templates, styles, sample data,
   components, and assets live on the server filesystem.
3. **Rendering** — Nunjucks converts a template and resolved data into HTML;
   Paged.js and Chromium convert the HTML into PDF bytes.
4. **Execution** — `runReport()` coordinates one durable report run, including
   lifecycle hooks, artifact storage, metadata, and failure compensation.
5. **Audit and delivery** — Prisma records the run, while authenticated API
   routes create runs and stream successful artifacts.

The main source locations are:

| Concern | Source |
| --- | --- |
| Shared manifest and API contracts | `lib/report-studio/contract.ts` |
| Report path safety and filesystem operations | `lib/report-studio/paths.ts`, `lib/report-studio/fs-service.ts` |
| Manifest and library operations | `lib/report-studio/manifest.ts`, `lib/report-studio/library.ts` |
| Starter templates | `lib/report-studio/templates.ts`, `report-templates/` |
| Import/export archives | `lib/report-studio/archive.ts` |
| Gallery cover images | `lib/report-studio/preview-image.ts` |
| HTML rendering and filters | `lib/report-studio/render/*` |
| PDF generation and pagination | `lib/report-studio/pdf/*` |
| Durable execution and output storage | `lib/report-studio/run/*` |
| Protected server actions | `app/(protected)/report-studio/actions.ts` |
| Preview, run, and download APIs | `app/api/report-studio/*`, `app/api/report-runs/*` |
| Editor and library UI | `components/report-studio/*` |
| Run persistence | `ReportRun` in `prisma/schema.prisma` |

## Physical storage

### Report definitions

Each report definition is a real directory under `public/reports`:

```text
public/reports/<report-id>/
  report.json
  main.njk
  data.json
  preview.png
  styles/
    main.css
  components/
  assets/
```

`report.json` is the central contract. `main.njk` is the render entry point,
`data.json` is the current design-time/default execution data, `preview.png` is
the generated gallery cover, and the remaining files are report-scoped
resources. Report IDs and report-relative paths are validated and resolved
through the Report Studio path-safety boundary.

### Starter templates

Starter templates offered on the "New report" screen use the same folder shape
under a separate root:

```text
report-templates/<template-id>/
  report.json
  main.njk
  ...
```

The root is deliberately outside `public/`. A template is never rendered for a
customer, never has a `ReportRun`, and must not be statically served; keeping it
out of `public/` also avoids repeating the `public/reports` placement that this
document already flags for removal.

`DefinitionKind` (`"report" | "template"`) selects the root. Both kinds share
one path-safety boundary, one manifest reader, and one render pipeline, so a
template needs no parallel implementation — only a different root.

### Generated artifacts

Generated PDFs are physically stored beneath the application-owned root:

```text
public/PDF/<configured-directory>/<resolved-file-name>.pdf
```

The manifest configures only a relative directory. It cannot replace or escape
the `public/PDF` root. Output resolution rejects absolute paths, drive paths,
backslashes, traversal, unsafe segments, and unsafe filenames, then performs a
final containment check on the resolved path.

The generated artifact path persisted in the database is relative to
`public/PDF`; absolute machine paths are never persisted or returned by the
browser API.

`public/PDF` is the selected deployment location for the current phase. The
supported application access path is the authenticated download API. Because
the files are physically under `public`, moving this root outside `public` is
required later if all direct static access must be eliminated.

## Report manifest

A current manifest has this shape:

```json
{
  "id": "customer-statement",
  "name": "Customer Statement",
  "main": "main.njk",
  "styles": "styles/main.css",
  "data": "data.json",
  "pagination": {
    "enabled": true,
    "format": "A4",
    "orientation": "portrait",
    "margins": "20mm",
    "footer": "Page {page} of {pages}"
  },
  "output": {
    "directory": "reports",
    "fileNameTemplate": "{reportId}-{timestamp}-{runId}.pdf",
    "collision": "suffix"
  }
}
```

Missing pagination and output settings receive schema defaults, so reports
created before durable runs remain valid.

Filename templates use a constrained token language rather than Nunjucks or
JavaScript. Supported tokens are:

| Token | Meaning |
| --- | --- |
| `{reportId}` | Stable report folder ID |
| `{runId}` | Unique execution ID |
| `{date}` | Local server date |
| `{time}` | Local server time |
| `{timestamp}` | Local server date and time |

The output service enforces the `.pdf` extension. Collision behavior is
non-destructive: the first file uses the resolved name, followed by `-1`, `-2`,
and so on. Existing artifacts are never overwritten.

## Creating a report

A report can be created three ways, from `/report-studio/new`:

| Source | Path |
| --- | --- |
| Blank | Built-in scaffold (`createReportScaffold`) |
| Starter template | Folder copy from `report-templates/<id>` |
| Archive | Unpack an exported `.zip` |

All three are the same operation — materialize a report folder from a source —
and all three go through two shared primitives in `lib/report-studio/library.ts`:

- `resolveNewReportId()` validates the id and refuses one that is taken. It
  never suffixes. An existing report's folder must not be silently replaced by
  a template copy or an import, so the author picks a different id instead.
- `materializeReport()` builds the folder in a `.staging-*` directory beside
  `public/reports` and publishes it with a single atomic `rename`. A failure
  part-way through leaves no half-written report in the Library — the same
  compensation shape `runReport()` uses for artifacts. Staging sits on the same
  filesystem as the destination so the rename cannot fail with `EXDEV`.

A template copy does not inherit the template's `preview.png`: the new report
diverges from the template as soon as it is edited, and covers are only
generated when absent, so an inherited cover would never be refreshed. The copy
also rewrites `report.json` so the new report owns its own `id` and `name`.

## Gallery cover images

Library and "New report" cards show `preview.png`, rendered by screenshotting
the first page of the definition's HTML (the same fast, unpaginated render the
editor preview uses) in headless Chromium.

The cover lives **inside the definition folder**. That placement is what makes
export and import work with no extra machinery: the cover is packed with the
rest of the folder, restored on import, and deleted with the report. A database
column or a sibling cache directory would each need their own cleanup path and
would eventually leak.

Generation is **lazy** — produced on the first request that needs it, then
served from disk. Concurrent misses for the same definition share one render
rather than each launching Chromium.

Covers are served through an authenticated route
(`/api/report-studio/[reportId]/thumbnail`, `/api/report-templates/[templateId]/thumbnail`)
rather than the static path `public/reports/<id>/preview.png` happens to expose
today. Templates live outside `public/` and have no static path at all, and the
report root is slated to move out of `public/`, so a static `<img src>` would
break for one caller now and both later.

**Known gap:** covers have no staleness detection. Editing a report does not
invalidate its cover; the file is regenerated only when absent. Deleting
`preview.png` from the editor's file tree forces a fresh one. Caching and
invalidation are deferred — see `docs/TODO.md`.

## Import and export archives

A report definition round-trips as a zip:

```text
<report-id>.zip
  export.json          <- envelope
  report/report.json   <- the definition, byte-identical to on-disk
  report/main.njk
  report/...
```

`export.json` is the **envelope** and is deliberately separate from
`report.json`. `report.json` is the report's own contract and must not differ
between an imported report and an authored one, so everything describing the
*transfer* lives in the envelope instead: archive schema version, source id and
name, exporter, timestamp, and a per-file SHA-256 manifest. Without the schema
version the format could never change; without checksums, corruption is
indistinguishable from tampering.

### CLI export

The same application archive format can be produced from the command line for
any report folder:

```text
npm run report:export -- <report-folder> [archive.zip] [--exported-by email]
```

The script writes `export.json` at the archive root and the complete report
definition beneath `report/`. It uses sorted report-relative paths, excludes
dot-file scratch, rejects symlinks and unsupported file types, enforces the
same entry and size limits as the importer, and records a SHA-256 checksum for
every archived file. An existing root-level `export.json` is treated as a
previous envelope and excluded from the nested report definition.

Export packs every file in the report folder except dot-file scratch (in-flight
render temp files). It refuses a report whose manifest is missing or invalid —
producing a definition that cannot be imported back is not worth doing.

Import creates a **new** report and never overwrites one. The archive's id and
name are provenance, not identity: the imported report is assigned its own, and
a difference is reported as a warning.

### Import security

An uploaded archive is untrusted input, and its contents become part of a
server-rendered report. Every guard runs **before** any byte is written:

| Guard | Behavior |
| --- | --- |
| Upload size | Rejected above `ARCHIVE_LIMITS.maxUploadBytes`, checked against the declared file size before buffering |
| Zip bomb | Entry and total size checked against the **declared uncompressed** size from the central directory, before inflating |
| Entry count | Rejected above `ARCHIVE_LIMITS.maxEntries` |
| Zip slip | Every entry path passes `assertSafeRelPath` — the same guard every other Report Studio write uses — rejecting absolute paths, drive letters, backslashes, and `..` |
| Prefix | Entries outside `report/` (other than `export.json`) are rejected |
| File type | Extensions must be in `ARCHIVE_ALLOWED_EXTENSIONS`, derived from `FILE_TYPE_BY_EXT` |
| Manifest | The archived `report.json` must satisfy `ReportManifestSchema` |
| Integrity | The archive must contain exactly the files the envelope declares, with matching checksums |
| Atomicity | Files are written to staging and published by rename; a rejected archive leaves nothing behind |

Symlinks are safe by construction rather than by detection: entries are always
written as regular files with their stored bytes, so a symlink entry becomes a
file containing the link text and cannot point anywhere.

Identification runs before content complaints, so selecting an unrelated zip
reports "not a Report Studio archive" rather than a confusing path error.

**This boundary must be revisited when RS-2 lands.** Nothing in a report folder
executes server-side today. Once `data.js` runs on the server with a database
context, importing an archive becomes importing server-executed code — closer to
installing a plugin than to uploading a file. See `docs/TODO.md` RS-2.

## Authoring and preview flow

The protected Report Studio library lists report directories and creates new
report scaffolds. The editor operates on the same physical report files through
authenticated server actions. The UI does not write directly to disk.

The preview flow is intentionally lightweight:

```text
Editor
  -> preview API
  -> load and validate report.json
  -> use supplied data or load data.json
  -> render main.njk through the report-scoped Nunjucks environment
  -> inline the configured stylesheet
  -> return HTML and warnings
```

Preview does not create a `ReportRun`, persist a PDF, or run full pagination.
It is an authoring aid rather than an auditable execution.

## Durable execution flow

`runReport()` is the central execution boundary. Callers should not assemble
rendering, storage, and audit behavior independently.

```text
Create run ID and start context
  -> critical database hook inserts RUNNING row
  -> load and validate manifest
  -> resolve supplied data or load manifest data.json
  -> snapshot manifest and resolved data
  -> render HTML
  -> apply Paged.js when pagination is enabled
  -> Chromium generates PDF bytes once
  -> pdf-lib reads the final page count
  -> calculate size and SHA-256 checksum
  -> write a same-directory temporary file
  -> atomically publish without overwriting an existing artifact
  -> critical database hook finalizes SUCCEEDED
  -> return the stable success result
```

The request's provenance and the data passed to the template are separate:

- `requestInput` records what the caller supplied, such as future customer IDs,
  date ranges, or filter parameters.
- `data` is the resolved snapshot actually supplied to Nunjucks.
- If resolved data is not supplied, the current provider loads the manifest's
  `data.json`.

This separation allows a future data provider or executable `data.js` layer to
change how data is obtained without changing PDF rendering, output storage, run
auditing, or delivery.

## Lifecycle hooks and failure semantics

The execution lifecycle supports:

- `onRunStarted`
- `onRunSucceeded`
- `onRunFailed`

Hooks declare whether they are critical. The database hook is always installed
and is critical because every attempted run must be auditable.

Failures return a stable `FAILED` result with a structured stage. Stages
distinguish lifecycle, manifest, data, render, PDF, storage, persistence, and
unexpected failures.

Filesystem publication and database finalization cannot form one transaction.
The runner therefore uses compensation:

1. The PDF is written to a temporary file and atomically published.
2. The database run is finalized only after publication succeeds.
3. If final database persistence fails, the overall run is `FAILED`.
4. The newly published PDF is removed.
5. A cleanup failure is added as a warning without hiding the original
   persistence failure.

Failures before artifact publication are finalized through `onRunFailed`, so a
render or PDF error still leaves a durable failed-run record.

## Run result contract

The internal result is a discriminated `SUCCEEDED` or `FAILED` value. Both
variants include the run ID, report ID, timestamps, duration, and warnings.

A successful internal result includes:

- absolute server path
- path relative to `public/PDF`
- relative directory and filename
- generated/static path and authenticated download path
- MIME type and byte size
- SHA-256 checksum
- page count

The public API maps this result to a browser-safe DTO and removes the absolute
server path. A failed result contains a structured stage, code, and message and
does not claim an artifact.

## Persistence model

`ReportRun` is the durable execution record. Its status is `RUNNING`,
`SUCCEEDED`, or `FAILED`.

It records:

- report ID and optional actor
- original request input
- resolved data snapshot
- manifest snapshot and definition hash
- output-relative path, filename, MIME type, size, checksum, and page count
- warnings
- error stage, code, message, and details
- start and completion timestamps and duration

Report definitions currently live only on the filesystem, so `reportId` is an
indexed string rather than a foreign key to a report table. The actor relation
uses `SET NULL`, preserving run history if a user is removed.

## API and authorization

| Endpoint | Purpose | Required access |
| --- | --- | --- |
| `GET/POST /api/report-studio/[reportId]/preview` | Render fast HTML preview | Report Studio read access |
| `GET /api/report-studio/[reportId]/thumbnail` | Report gallery cover (lazily rendered) | Report Studio read access |
| `GET /api/report-templates/[templateId]/thumbnail` | Template gallery cover (lazily rendered) | Report Studio read access |
| `GET /api/report-studio/[reportId]/archive` | Export a report definition as a zip | `reports:manage` |
| `POST /api/report-studio/import` | Import an archive as a new report | `reports:manage` |
| `POST /api/report-studio/import/inspect` | Read an archive's envelope without importing | `reports:manage` |
| `POST /api/report-studio/[reportId]/runs` | Execute and persist one PDF run | `reports:export` or `reports:manage` |
| `GET /api/report-runs/[runId]/pdf` | Stream a successful persisted artifact | `reports:export` or `reports:manage` |
| `POST /api/report-studio/[reportId]/pdf` | Legacy compatible generate-and-stream path through `runReport()` | `reports:export` or `reports:manage` |

Definition import/export is gated on `reports:manage`, **not** `reports:export`.
`reports:export` means "may generate and download a PDF" and is held by roles
such as `banking-operations` that cannot open Report Studio at all; they must
not be able to pull down authored source they cannot otherwise read. No new
permission was introduced — the `admin` role enumerates permissions explicitly
and has no wildcard, so a new one would require both a `roles.json` change and a
data migration to reach existing deployments.

Import and inspect are routes rather than server actions because the payload is
a file: server actions cap request bodies at 1MB by default, well below
`ARCHIVE_LIMITS.maxUploadBytes`.

The PDF viewer uses the run endpoint and then loads the returned authenticated
download path. It does not execute the report a second time.

The download route accepts only a successful run with a persisted relative
path, resolves that path again through output containment, and sanitizes the
download filename before returning bytes.

## Security boundaries

- Report IDs and editable report-relative paths are validated before disk I/O.
- Uploaded archive entry paths are validated through the same boundary before
  extraction, and archives are published atomically from staging.
- Nunjucks includes are scoped to the current report directory.
- Output directories and artifact paths are constrained beneath `public/PDF`.
- Filename templates expose only fixed tokens and cannot execute code.
- Artifacts are published without overwriting existing files.
- Absolute server paths are omitted from browser DTOs and database records.
- API routes repeat authorization on the server; UI visibility is not treated
  as an authorization boundary.
- Generated PDF download requires export/manage permission.
- Report definitions are trusted-author content. Executable report data logic
  is not currently enabled and will require a server-only definition root and
  a constrained execution surface before introduction.

## Operational verification

For a normal UI smoke test:

1. Sign in with `reports:export` or `reports:manage`.
2. Open a report in Report Studio.
3. Select **Generate PDF** or open the PDF viewer.
4. Confirm the persisted PDF loads in the viewer.
5. Confirm a `SUCCEEDED` `ReportRun` exists with page count and artifact
   metadata.
6. Generate again and confirm collision suffixing rather than overwrite.

For a failure test, use an invalid report template or manifest and confirm the
API returns `FAILED` and the database retains the failed stage and message.

Schema changes require the normal Prisma migration and client-generation flow.
Production verification should include Prisma validation, TypeScript, focused
lint, a Next.js build, a successful real PDF run, a failed run, and containment
and collision smoke tests.

## Extension points

The intended extension boundaries are:

- **New data source:** resolve caller input to a data snapshot before rendering;
  preserve `requestInput` and resolved `data` separately.
- **New lifecycle integration:** add a hook and explicitly choose critical or
  best-effort behavior.
- **New output backend:** replace the output-storage implementation while
  keeping the artifact and run-result contracts stable.
- **Run history UI:** query `ReportRun` through an authorized service/API rather
  than reading Prisma directly from client components.
- **Private artifact storage:** move the application-owned output root outside
  `public` while retaining relative database paths and the authenticated
  download route.
- **Executable report data:** follow the guarded `data.js` direction in
  `docs/TODO.md`; do not expose executable report files through the public
  definition root.
