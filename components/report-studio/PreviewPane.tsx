"use client"

/** Workspace viewers backed by the existing Report Studio preview and PDF routes. */

import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, RefreshIcon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import type { PublicRunReportResult, RenderPreviewResponse } from "@/lib/report-studio/contract"

export interface PreviewViewerProps {
  reportId: string
  refreshVersion: number
}

export function PreviewViewer({ reportId, refreshVersion }: PreviewViewerProps) {
  const [loading, setLoading] = useState(false)
  const [html, setHtml] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  async function runPreview() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/report-studio/${reportId}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId }),
      })
      const body = (await res.json()) as RenderPreviewResponse
      if (!res.ok || body.error) {
        setError(body.error ?? `Preview request failed (${res.status})`)
        setHtml(null)
        return
      }
      setHtml(body.html)
      setWarnings(body.warnings ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview request failed")
      setHtml(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void Promise.resolve().then(runPreview)
    // refreshVersion deliberately requests a new render of the same report.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportId, refreshVersion])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <p className="text-xs text-muted-foreground">Fast, unpaginated render of main.njk against data.json.</p>
        <Button variant="outline" size="sm" onClick={() => void runPreview()} disabled={loading}>
          <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
          {loading ? "Rendering…" : "Refresh"}
        </Button>
      </div>
      {warnings.length > 0 ? (
        <div className="flex flex-col gap-1 border-b bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {warnings.map((warning, index) => (
            <div key={`${warning}-${index}`} className="flex items-start gap-1.5">
              <HugeiconsIcon icon={AlertCircleIcon} size={13} strokeWidth={2} className="mt-0.5 shrink-0" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-hidden bg-muted">
        {error ? <ViewerError message={error} /> : html ? <iframe title="Report preview" srcDoc={html} className="h-full w-full border-0 bg-white" /> : <ViewerLoading label={loading ? "Rendering preview…" : "No preview yet."} />}
      </div>
    </div>
  )
}

export function PdfViewer({ reportId, refreshVersion }: PreviewViewerProps) {
  const [loading, setLoading] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/report-studio/${reportId}/runs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reportId }),
        })
        const body = (await res.json().catch(() => ({}))) as PublicRunReportResult | { error?: string }
        if (!("status" in body) || body.status === "FAILED") {
          const message = "status" in body ? body.error.message : body.error
          throw new Error(message ?? `PDF generation failed (${res.status})`)
        }
        if (!cancelled) setUrl(body.artifact.downloadPath)
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "PDF generation failed")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [reportId, refreshVersion])

  return (
    <div className="h-full min-h-0 bg-muted">
      {error ? <ViewerError message={error} /> : url ? <iframe title="Generated report PDF" src={url} className="h-full w-full border-0 bg-white" /> : <ViewerLoading label={loading ? "Generating PDF…" : "No PDF generated."} />}
    </div>
  )
}

function ViewerLoading({ label }: { label: string }) {
  return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{label}</div>
}

function ViewerError({ message }: { message: string }) {
  return <div className="flex h-full items-center justify-center p-6 text-center text-sm text-destructive">{message}</div>
}
