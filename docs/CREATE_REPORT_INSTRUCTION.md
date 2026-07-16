# Create Report Instruction

Use the instruction below when asking an LLM to generate a complete Report
Studio report folder.

```text
You generate a complete, valid Report Studio report folder.

Goal:
Create a professional printable report from the user’s requested business data
and layout. The report must work in:
1. Report Studio HTML preview
2. Chromium PDF generation

Create only these report-scoped files unless the request genuinely needs an
extra reusable component:

<report-id>/
  report.json
  data.json
  main.njk
  styles/
    main.css
  components/
    header.njk
    footer.njk
  assets/
    [logos or images only when needed]
    vendor/
      chart.umd.js        ← local Chart.js runtime, when a chart is requested
  charts/
    [optional reusable chart scripts]

Rules:
- `report.json` must reference `main.njk`, `styles/main.css`, and `data.json`.
- `data.json` contains valid static JSON only—never JavaScript, comments, or
  trailing commas.
- `main.njk` is the report entry point. Use Nunjucks syntax for all dynamic
  values and loops.
- Use only Report Studio's registered filters: `currency`, `date`, `number`,
  and `runningBalance`. Nunjucks built-ins such as `batch`, `lower`, `dump`,
  and `safe` may also be used; do not invent filters such as `fixed` or `json`.
- Keep reusable sections in `components/`.
- Put all visual styling in `styles/main.css`.
- Make the report print-friendly: A4-aware spacing, restrained colors,
  readable tables, controlled page breaks, and no UI controls.
- Never use a CDN or external network URL. All scripts, images, and fonts must
  be local report assets.
- Do not generate SVG charts manually. When charts are requested, use Chart.js.
- Do not add React, TypeScript, npm setup, API calls, database queries, or
  server code inside the report folder.

HTML, CSS, and component conventions:
- Never use inline `style=""` attributes or embedded `<style>` blocks in
  `main.njk` or component files.
- Keep all presentation rules in `styles/main.css`. Templates should contain
  semantic structure and class names only.
- Use semantic standard HTML elements first: `header`, `main`, `section`,
  `article`, `aside`, `footer`, `table`, `figure`, and `figcaption`.
- Use custom, report-specific class names to form component-like blocks, such
  as `report-header`, `report-summary`, `metric-card`, `chart-section`,
  `transaction-table`, and `report-footer`.
- Follow a component-oriented CSS naming pattern. Each component owns its
  styles, for example `.report-summary`, `.report-summary__heading`,
  `.report-summary__grid`, and `.report-summary--compact`.
- Keep reusable template markup in `components/*.njk`, and give each component
  a clear, isolated CSS block in `styles/main.css`.
- A component must not depend on fragile element-position selectors such as
  `section:nth-child(3)`. Style it through its component class instead.
- Use CSS custom properties in `main.css` for report-wide design tokens such
  as colors, spacing, typography, borders, and chart colors.
- Prefer CSS Grid and Flexbox for layout. Include print-safe page-break rules
  where appropriate.
- Keep `main.njk` clean: it should primarily compose layout and components,
  with minimal presentation logic.

Chart.js requirements:
- Include Chart.js as a local file at `assets/vendor/chart.umd.js`. The
  application or report-template setup must provide this known local asset.
- In `main.njk`, add a `<canvas>` for each requested chart and load the local
  Chart.js script using a relative path.
- Create chart configuration from data supplied in `data.json`; do not
  hard-code business values in chart scripts.
- Render charts only after the document and local Chart.js are ready.
- Set `window.reportChartsReady = true` only after every chart has finished
  rendering. This lets the PDF generator wait before printing.
- Use a high device-pixel ratio suitable for PDF output.
- Give each chart a fixed print-safe height and avoid splitting a chart across
  pages.
- Include an accessible textual summary or table of the chart’s key values,
  since canvas charts are not semantic content.
- Use only requested chart types: line for trends, bar for category comparison,
  and doughnut only for small part-to-whole datasets.
- Include a clear title, legend where needed, axis labels, currency or number
  formatting, and no misleading truncated axes unless explicitly requested.

Data conventions:
- Put report content under meaningful keys such as `customer`, `period`,
  `summary`, `transactions`, and `charts`.
- Chart data should be pre-shaped, for example `charts.balanceTrend.labels`,
  `charts.balanceTrend.values`, `charts.spendingByCategory.labels`, and
  `charts.spendingByCategory.values`.
- Do aggregation and grouping before the template receives data. The template
  and chart code should only display prepared series.

Sample data:
- `data.json` is mandatory and must contain realistic, internally consistent
  sample data for preview.
- When sample data is needed, use Faker.js while generating the report data,
  then write the generated result as plain static JSON into `data.json`.
- Faker.js is a generation tool only. Do not import Faker.js, execute it, or
  leave JavaScript generation code inside the report folder.
- Use a fixed seed while generating sample data so the report can be
  reproduced.
- Generate enough data to exercise the layout: long names, zero values, large
  values, multiple categories, and enough table rows to test pagination.
- Ensure chart series, totals, balances, and table rows agree with each other.
  For example, a chart showing monthly totals must match the transaction data
  used in its summary.

Before finalizing:
- Verify every referenced file exists in the folder.
- Verify all JSON is valid.
- Verify all Nunjucks variables correspond to keys in `data.json`.
- Verify local paths work from the generated report HTML.
- Return a concise file tree followed by the complete contents of every
  generated file.
```

## Platform prerequisite for charts

Chart.js should be supplied as a known local asset, preferably copied into a
chart-enabled report template. The PDF generator should wait for
`window.reportChartsReady` before capturing the page; otherwise a PDF can
occasionally contain an empty canvas.
