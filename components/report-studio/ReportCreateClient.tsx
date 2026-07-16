"use client"

/**
 * Report Studio — "New report" screen.
 *
 * Three ways to start a report — blank, from a starter template, or from an
 * exported archive — presented as one gallery because they are one operation
 * underneath: materialize a report folder from a source (see
 * lib/report-studio/library.ts `materializeReport`). All three land in the
 * editor.
 */

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon, Alert02Icon, Upload01Icon } from "@hugeicons/core-free-icons"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createReport, createReportFromTemplate } from "@/app/(protected)/report-studio/actions"
import type { ReportArchiveEnvelope, ReportTemplateSummary } from "@/lib/report-studio/contract"

export interface ReportCreateClientProps {
  templates: ReportTemplateSummary[]
  loadError?: string
}

/** What the author picked in the gallery, carried into the name dialog. */
type Source =
  | { kind: "blank" }
  | { kind: "template"; templateId: string; templateName: string }
  | { kind: "archive"; file: File; envelope: ReportArchiveEnvelope }

export function ReportCreateClient({ templates, loadError }: ReportCreateClientProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [source, setSource] = useState<Source | null>(null)
  const [name, setName] = useState("")
  const [reportId, setReportId] = useState("")
  const [busy, setBusy] = useState(false)
  const [inspecting, setInspecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function openDialog(next: Source, defaultName: string, defaultId = "") {
    setSource(next)
    setName(defaultName)
    setReportId(defaultId)
    setError(null)
  }

  function closeDialog() {
    setSource(null)
    setName("")
    setReportId("")
    setError(null)
  }

  /** Read the archive's envelope so the form can prefill its name and id. */
  async function handleFilePicked(file: File) {
    setInspecting(true)
    setError(null)

    try {
      const body = new FormData()
      body.append("file", file)

      const response = await fetch("/api/report-studio/import/inspect", { method: "POST", body })
      const result = (await response.json()) as
        | { ok: true; envelope: ReportArchiveEnvelope }
        | { ok: false; error: string }

      if (!result.ok) {
        toast.error("Could not read archive", { description: result.error })
        return
      }

      openDialog(
        { kind: "archive", file, envelope: result.envelope },
        result.envelope.reportName,
        result.envelope.reportId
      )
    } catch {
      toast.error("Could not read archive", { description: "The upload failed." })
    } finally {
      setInspecting(false)
      // Allow re-picking the same file after a failure.
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function submitArchive(file: File): Promise<{ ok: boolean; id?: string; error?: string }> {
    const body = new FormData()
    body.append("file", file)
    body.append("name", name.trim())
    if (reportId.trim()) body.append("id", reportId.trim())

    const response = await fetch("/api/report-studio/import", { method: "POST", body })
    const result = (await response.json()) as
      | { ok: true; id: string; name: string; warnings: string[] }
      | { ok: false; error: string }

    if (!result.ok) return { ok: false, error: result.error }

    for (const warning of result.warnings) {
      toast.info(warning)
    }
    return { ok: true, id: result.id }
  }

  async function handleCreate() {
    if (!source || !name.trim() || busy) return

    setBusy(true)
    setError(null)

    try {
      const id = reportId.trim() || undefined

      const result =
        source.kind === "archive"
          ? await submitArchive(source.file)
          : source.kind === "template"
            ? await createReportFromTemplate({ templateId: source.templateId, name: name.trim(), id })
            : await createReport({ name: name.trim(), id })

      if (!result.ok || !result.id) {
        // Nothing was created — an id collision is the common case, and the
        // author fixes it by editing the id field rather than starting over.
        setError(result.error ?? "Could not create report")
        return
      }

      toast.success("Report created")
      router.push(`/report-studio/${result.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create report")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl font-medium text-foreground">New report</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Start from a blank report, copy a starter template, or import a report archive you
          exported earlier.
        </p>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <HugeiconsIcon icon={Alert02Icon} />
          <AlertTitle>Templates unavailable</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SourceCard
          title="Blank report"
          description="A starter main.njk, data.json, and stylesheet."
          onSelect={() => openDialog({ kind: "blank" }, "")}
        >
          <div className="flex h-full items-center justify-center bg-muted/40">
            <HugeiconsIcon
              icon={Add01Icon}
              size={32}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />
          </div>
        </SourceCard>

        {templates.map((template) => (
          <SourceCard
            key={template.id}
            title={template.name}
            description="Starter template"
            onSelect={() =>
              openDialog(
                { kind: "template", templateId: template.id, templateName: template.name },
                template.name
              )
            }
          >
            {/* Covers render on first request and can take a few seconds. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/report-templates/${template.id}/thumbnail`}
              alt=""
              loading="lazy"
              className="h-full w-full bg-white object-cover object-top"
            />
          </SourceCard>
        ))}

        <SourceCard
          title="Import archive"
          description={inspecting ? "Reading archive…" : "Restore a report from an exported .zip."}
          onSelect={() => fileInputRef.current?.click()}
          disabled={inspecting}
        >
          <div className="flex h-full items-center justify-center bg-muted/40">
            <HugeiconsIcon
              icon={Upload01Icon}
              size={32}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />
          </div>
        </SourceCard>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void handleFilePicked(file)
        }}
      />

      <Dialog open={source !== null} onOpenChange={(open) => (open ? null : closeDialog())}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {source?.kind === "archive"
                ? "Import report"
                : source?.kind === "template"
                  ? `New report from ${source.templateName}`
                  : "New blank report"}
            </DialogTitle>
            <DialogDescription>
              {source?.kind === "archive"
                ? "The archive's files are copied into a new report. The existing reports are never replaced."
                : "Creates a report folder under public/reports."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="rs-new-report-name">Report name</Label>
              <Input
                id="rs-new-report-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Customer Statement"
                autoFocus
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="rs-new-report-id">
                Report id <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="rs-new-report-id"
                value={reportId}
                onChange={(event) => setReportId(event.target.value)}
                placeholder="Derived from the name"
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                Lowercase letters, numbers, dash, and underscore. This is the folder name.
              </p>
            </div>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button disabled={busy || !name.trim()} onClick={handleCreate}>
              {busy ? "Creating…" : source?.kind === "archive" ? "Import report" : "Create report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface SourceCardProps {
  title: string
  description: string
  onSelect: () => void
  disabled?: boolean
  children: React.ReactNode
}

/** One gallery tile: a cover area plus a title/description footer. */
function SourceCard({ title, description, onSelect, disabled, children }: SourceCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-colors hover:border-primary focus-visible:border-primary focus-visible:outline-none disabled:opacity-60"
    >
      <div className="aspect-[3/4] w-full overflow-hidden border-b">{children}</div>
      <div className="flex flex-col gap-1 p-4">
        <span className="font-medium text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </div>
    </button>
  )
}
