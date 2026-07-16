/**
 * Report Studio — read an archive's envelope without importing it.
 *
 * POST /api/report-studio/import/inspect   multipart: file
 *   -> { ok: true, envelope } | { ok: false, error }
 *
 * Backs the import form: the author picks a file, sees the report name and id
 * it carries, and can change them before committing. Runs the same validation
 * the real import does, so a bad archive is rejected at pick time rather than
 * after the author has filled in a form.
 *
 * Reads only — nothing is written, no report is created.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { ARCHIVE_LIMITS } from "@/lib/report-studio/contract"
import { inspectReportArchive } from "@/lib/report-studio/archive"

export const runtime = "nodejs"

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioWrite)
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: "Expected a multipart upload." }, { status: 400 })
  }

  const file = form.get("file")
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No archive was uploaded." }, { status: 400 })
  }

  if (file.size > ARCHIVE_LIMITS.maxUploadBytes) {
    return NextResponse.json(
      {
        ok: false,
        error: `Archive is larger than the ${Math.floor(
          ARCHIVE_LIMITS.maxUploadBytes / (1024 * 1024)
        )}MB upload limit.`,
      },
      { status: 413 }
    )
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const envelope = await inspectReportArchive(bytes)
    return NextResponse.json({ ok: true, envelope })
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to read archive." },
      { status: 400 }
    )
  }
}
