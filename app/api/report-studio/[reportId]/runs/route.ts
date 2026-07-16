import { NextResponse } from "next/server"
import {
  RunReportRequestSchema,
  toPublicRunReportResult,
  type PublicRunReportResult,
} from "@/lib/report-studio/contract"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { runReport } from "@/lib/report-studio/run/run-report"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
): Promise<NextResponse<PublicRunReportResult | { error: string }>> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioExport)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  let body: unknown = {}
  try {
    const rawBody = await request.text()
    if (rawBody.trim()) body = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 })
  }
  const parsed = RunReportRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((issue) => issue.message).join("; ") }, { status: 400 })
  }

  const { reportId } = await context.params
  const result = await runReport({
    reportId,
    data: parsed.data.data,
    requestInput: parsed.data.requestInput,
    actorUserId: auth.session.user.id,
  })
  return NextResponse.json(toPublicRunReportResult(result), {
    status: result.status === "SUCCEEDED" ? 201 : 500,
  })
}
