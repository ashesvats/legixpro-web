/**
 * Report Studio — report cover image.
 *
 * GET /api/report-studio/[reportId]/thumbnail
 * Response: image/png
 *
 * Served through an authenticated route rather than the static path that
 * `public/reports/<id>/preview.png` happens to expose today: the definition
 * root is slated to move out of `public/` (docs/REPORT_STUDIO_ARCHITECTURE.md),
 * and the template root is already outside it, so a static <img src> would
 * break for one of the two callers.
 *
 * Generation is lazy — the first request renders it, which can take a few
 * seconds. See lib/report-studio/preview-image.ts.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { getOrCreatePreviewImage } from "@/lib/report-studio/preview-image"

export const runtime = "nodejs"

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse | Response> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioRead)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { reportId } = await context.params

  try {
    const { buffer, contentType } = await getOrCreatePreviewImage("report", reportId)
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        // The cached file is only regenerated when absent, so it can go stale
        // against an edited report. Revalidating keeps a deleted preview.png
        // from being masked by a browser copy.
        "Cache-Control": "private, no-cache, must-revalidate",
      },
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to render report preview." },
      { status: 400 }
    )
  }
}
