/**
 * Report Studio — import a report definition from an archive.
 *
 * POST /api/report-studio/import          multipart: file, name?, id?
 *   -> { ok: true, id, name, warnings } | { ok: false, error }
 *
 * A route rather than a server action because the payload is a file: server
 * actions cap request bodies at 1MB by default, well under an archive's
 * `ARCHIVE_LIMITS.maxUploadBytes`.
 *
 * Gated on `reports:manage` — same reasoning as export, and then some. An
 * archive is untrusted content that becomes part of a server-rendered report;
 * `lib/report-studio/archive.ts` documents the guards.
 */

import { NextResponse } from "next/server"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { ARCHIVE_LIMITS, ReportIdSchema } from "@/lib/report-studio/contract"
import { unpackReportArchive } from "@/lib/report-studio/archive"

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

  // Reject on the declared size before buffering the whole upload into memory.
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

  const rawName = form.get("name")
  const rawId = form.get("id")

  const name = typeof rawName === "string" && rawName.trim() ? rawName.trim() : undefined
  const id = typeof rawId === "string" && rawId.trim() ? rawId.trim() : undefined

  if (id) {
    const parsedId = ReportIdSchema.safeParse(id)
    if (!parsedId.success) {
      return NextResponse.json(
        { ok: false, error: parsedId.error.issues[0]?.message ?? "Invalid report id." },
        { status: 400 }
      )
    }
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const result = await unpackReportArchive(bytes, { name, id })
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to import archive." },
      { status: 400 }
    )
  }
}
