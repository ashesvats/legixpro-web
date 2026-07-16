/**
 * Report Studio — PDF generation endpoint (WP2 §7, §10)
 *
 * POST /api/report-studio/[reportId]/pdf
 * Body (optional): GeneratePdfRequest's data field — { data?: unknown }
 *   (reportId itself comes from the route segment, not the body)
 * Success: 200, Content-Type: application/pdf, raw PDF bytes.
 * Failure: JSON GeneratePdfError — { error: string }.
 *
 * Renders the report and runs it through headless Chromium. Honors
 * `report.json.pagination`: Paged.js drives page counters/footers when
 * enabled, otherwise a plain single-flow print.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { GeneratePdfError } from "@/lib/report-studio/contract"
import { generateReportPdf } from "@/lib/report-studio/pdf/generate"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioExport)
  if (!auth.ok) {
    return NextResponse.json<GeneratePdfError>({ error: auth.error }, { status: auth.status })
  }

  const { reportId } = await context.params

  let data: unknown
  try {
    const contentLength = request.headers.get("content-length")
    if (contentLength && Number(contentLength) > 0) {
      const body = (await request.json()) as { data?: unknown }
      data = body?.data
    }
  } catch {
    return NextResponse.json<GeneratePdfError>({ error: "Invalid JSON request body." }, { status: 400 })
  }

  try {
    const { pdf } = await generateReportPdf(reportId, data)
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${reportId}.pdf"`,
        "Content-Length": String(pdf.byteLength),
      },
    })
  } catch (error) {
    return NextResponse.json<GeneratePdfError>(
      { error: error instanceof Error ? error.message : "Failed to generate report PDF." },
      { status: 500 }
    )
  }
}
