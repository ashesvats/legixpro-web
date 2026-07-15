"use client"

/**
 * Report Studio — preview + PDF generation.
 *
 * Calls WP2's route handlers directly via fetch (not server actions — those
 * are route handlers per the plan, §9 / §12 WP2):
 *   - POST /api/report-studio/{reportId}/preview → fast, unpaginated HTML
 *     preview rendered against the report's data.json.
 *   - POST /api/report-studio/{reportId}/pdf → full paginated PDF bytes.
 *
 * Rendered as a slide-over (Sheet) so it can be opened from the editor
 * toolbar without leaving the tab/tree layout.
 */

import { useState } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, RefreshIcon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { RenderPreviewResponse } from "@/lib/report-studio/contract"

export interface PreviewPaneProps {
  reportId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PreviewPane({ reportId, open, onOpenChange }: PreviewPaneProps) {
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

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next && html === null && !loading) {
          void runPreview()
        }
      }}
    >
      <SheetContent side="right" className="w-full gap-0 sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Preview</SheetTitle>
          <SheetDescription>
            Fast, unpaginated render of main.njk against data.json. Actual pagination is applied
            at PDF generation time.
          </SheetDescription>
        </SheetHeader>
        <div className="flex items-center justify-between gap-2 border-y px-4 py-2">
          <Button variant="outline" size="sm" onClick={() => void runPreview()} disabled={loading}>
            <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
            {loading ? "Rendering…" : "Refresh"}
          </Button>
          {warnings.length > 0 ? (
            <span className="text-xs text-muted-foreground">{warnings.length} warning(s)</span>
          ) : null}
        </div>
        {warnings.length > 0 ? (
          <div className="flex flex-col gap-1 border-b bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            {warnings.map((warning, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <HugeiconsIcon icon={AlertCircleIcon} size={13} strokeWidth={2} className="mt-0.5 shrink-0" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-hidden bg-muted">
          {error ? (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-destructive">
              {error}
            </div>
          ) : html ? (
            <iframe title="Report preview" srcDoc={html} className="h-full w-full border-0 bg-white" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {loading ? "Rendering preview…" : "No preview yet."}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** Triggers WP2's PDF route and downloads the resulting bytes. */
export async function generateReportPdf(reportId: string): Promise<void> {
  try {
    const res = await fetch(`/api/report-studio/${reportId}/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId }),
    })
    if (!res.ok) {
      let message = `PDF generation failed (${res.status})`
      try {
        const body = (await res.json()) as { error?: string }
        if (body.error) message = body.error
      } catch {
        // response wasn't JSON; keep the generic message
      }
      toast.error("PDF generation failed", { description: message })
      return
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${reportId}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success("PDF generated")
  } catch (error) {
    toast.error("PDF generation failed", {
      description: error instanceof Error ? error.message : undefined,
    })
  }
}
