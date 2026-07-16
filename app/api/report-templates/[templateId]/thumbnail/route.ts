/**
 * Report Studio — starter template cover image.
 *
 * GET /api/report-templates/[templateId]/thumbnail
 * Response: image/png
 *
 * The template twin of `/api/report-studio/[reportId]/thumbnail`. Templates
 * live under `report-templates/` (outside `public/`), so this route is the
 * ONLY way to see one — there is no static path to fall back to.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { getOrCreatePreviewImage } from "@/lib/report-studio/preview-image"

export const runtime = "nodejs"

export async function GET(
  _request: Request,
  context: { params: Promise<{ templateId: string }> }
): Promise<NextResponse | Response> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioRead)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { templateId } = await context.params

  try {
    const { buffer, contentType } = await getOrCreatePreviewImage("template", templateId)
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-cache, must-revalidate",
      },
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to render template preview." },
      { status: 400 }
    )
  }
}
