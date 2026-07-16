import { readFile } from "node:fs/promises"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authorizeApiRequest } from "@/lib/rbac/api-guard"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { resolveStoredReportArtifact } from "@/lib/report-studio/run/output-storage"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> }
): Promise<NextResponse> {
  const auth = await authorizeApiRequest(ACCESS_POLICIES.actions.reportStudioExport)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { runId } = await context.params
  const run = await prisma.reportRun.findUnique({
    where: { id: runId },
    select: {
      status: true,
      outputStoragePath: true,
      outputFileName: true,
      outputMimeType: true,
      outputSizeBytes: true,
    },
  })
  if (!run || run.status !== "SUCCEEDED" || !run.outputStoragePath) {
    return NextResponse.json({ error: "Generated report PDF not found." }, { status: 404 })
  }

  try {
    const absolutePath = resolveStoredReportArtifact(run.outputStoragePath)
    const pdf = await readFile(absolutePath)
    const fileName = (run.outputFileName ?? "report.pdf").replace(/["\r\n]/g, "")
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": run.outputMimeType ?? "application/pdf",
        "Content-Disposition": `inline; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Content-Length": String(run.outputSizeBytes ?? pdf.byteLength),
        "Cache-Control": "private, no-store",
      },
    })
  } catch {
    return NextResponse.json({ error: "Generated report artifact is unavailable." }, { status: 404 })
  }
}
