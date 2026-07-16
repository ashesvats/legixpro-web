/**
 * Report Studio — export a report definition as an archive.
 *
 * GET /api/report-studio/[reportId]/archive
 * Response: application/zip (attachment)
 *
 * Gated on `reports:manage`, NOT `reports:export`. `reports:export` means
 * "may generate and download a PDF" and is held by roles like
 * `banking-operations` that cannot open Report Studio at all — they must not
 * be able to pull down template source they can't otherwise read. See
 * docs/AUTHENTICATION.md.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { packReportArchive } from "@/lib/report-studio/archive"

export const runtime = "nodejs"

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse | Response> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioWrite)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { reportId } = await context.params

  try {
    const { fileName, bytes } = await packReportArchive(reportId, {
      exportedBy: auth.session.user.email,
    })

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(bytes.byteLength),
        // fileName is `<reportId>.zip` and reportId is schema-validated
        // kebab/snake, so it carries nothing that needs escaping here.
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to export report." },
      { status: 400 }
    )
  }
}
