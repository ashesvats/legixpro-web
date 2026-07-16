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
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { RenderPreviewResponse } from "@/lib/report-studio/contract"
import { renderReport } from "@/lib/report-studio/render/render"

export const runtime = "nodejs"

function previewError(error: string, status: number): NextResponse<RenderPreviewResponse> {
  return NextResponse.json({ html: "", warnings: [], error }, { status })
}

/** Resolve the caller's read access before any body parsing or rendering. */
async function authorizePreview(): Promise<NextResponse<RenderPreviewResponse> | null> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioRead)
  return auth.ok ? null : previewError(auth.error, auth.status)
}

async function handlePreview(reportId: string, data: unknown): Promise<NextResponse<RenderPreviewResponse>> {
  try {
    const { html, warnings } = await renderReport(reportId, data)
    return NextResponse.json({ html, warnings })
  } catch (error) {
    return previewError(
      error instanceof Error ? error.message : "Failed to render report preview.",
      400
    )
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse<RenderPreviewResponse>> {
  const denied = await authorizePreview()
  if (denied) {
    return denied
  }

  const { reportId } = await context.params
  return handlePreview(reportId, undefined)
}

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse<RenderPreviewResponse>> {
  const denied = await authorizePreview()
  if (denied) {
    return denied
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
    return previewError("Invalid JSON request body.", 400)
  }

  return handlePreview(reportId, data)
}
