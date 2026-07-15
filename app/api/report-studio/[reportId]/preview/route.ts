/**
 * Report Studio — fast HTML preview endpoint (WP2 §9)
 *
 * POST/GET /api/report-studio/[reportId]/preview
 * Body (POST, optional): { data?: unknown }  — overrides the report's data.json
 * Response: RenderPreviewResponse — { html, warnings, error? }
 *
 * Renders `manifest.main` against the report's `data.json` (or the supplied
 * override) WITHOUT running the Paged.js pagination layer, for a fast preview
 * in the editor. Full paginated output happens at PDF-generation time (see
 * `../pdf/route.ts`).
 */

import { NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { RenderPreviewResponse } from "@/lib/report-studio/contract"
import { renderReport } from "@/lib/report-studio/render/render"

export const runtime = "nodejs"

async function handlePreview(reportId: string, data: unknown): Promise<NextResponse<RenderPreviewResponse>> {
  await requireAuth()

  try {
    const { html, warnings } = await renderReport(reportId, data)
    return NextResponse.json({ html, warnings })
  } catch (error) {
    return NextResponse.json(
      {
        html: "",
        warnings: [],
        error: error instanceof Error ? error.message : "Failed to render report preview.",
      },
      { status: 400 }
    )
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse<RenderPreviewResponse>> {
  const { reportId } = await context.params
  return handlePreview(reportId, undefined)
}

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse<RenderPreviewResponse>> {
  const { reportId } = await context.params

  let data: unknown
  try {
    const contentLength = request.headers.get("content-length")
    if (contentLength && Number(contentLength) > 0) {
      const body = (await request.json()) as { data?: unknown }
      data = body?.data
    }
  } catch {
    return NextResponse.json({ html: "", warnings: [], error: "Invalid JSON request body." }, { status: 400 })
  }

  return handlePreview(reportId, data)
}
