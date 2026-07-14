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
