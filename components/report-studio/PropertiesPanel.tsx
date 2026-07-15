"use client"

/**
 * Report Studio — file-type-aware Properties panel (plan §8.1).
 *
 * The panel is contextual to the selected tab and switches its field set by
 * `FileType`:
 *  - njk / html / css / js / markdown / other → basic file properties.
 *  - json (incl. data.json) → validity status, prettify action, top-level keys.
 *  - image → read-only metadata (dimensions, size, format) + alt text/display
 *    width authoring fields. Those two fields have no home in the frozen
 *    contract yet (FileProperties has no image-metadata slot), so they are
 *    kept as local, non-persisted draft state — see report-studio.types.ts.
 *  - pdf → page/output properties bound to report.json's `pagination` block,
 *    saved via `saveReportManifest`.
 */

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  CheckmarkCircle02Icon,
  AlertCircleIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"
import { saveReportManifest } from "@/app/(protected)/report-studio/actions"
import {
  PageFormat,
  PageOrientation,
  type PaginationConfig,
  type ReportManifest,
} from "@/lib/report-studio/contract"
import type { ImagePropertiesDraft, OpenTab } from "./report-studio.types"

export interface PropertiesPanelProps {
  reportId: string
  tab: OpenTab | null
  manifest: ReportManifest | null
  onManifestSaved: (manifest: ReportManifest) => void
  onPrettifyJson: (path: string, formatted: string) => void
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function FileBasics({ tab }: { tab: OpenTab }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <PropertyRow label="Path" value={tab.path} />
      <PropertyRow label="Type" value={tab.fileType} />
      <PropertyRow label="Size" value={formatBytes(tab.size)} />
      <PropertyRow
        label="Modified"
        value={tab.modifiedAt ? new Date(tab.modifiedAt).toLocaleString() : "—"}
      />
      <PropertyRow
        label="Status"
        value={
          <Badge variant={tab.dirty ? "secondary" : "outline"}>
            {tab.dirty ? "Unsaved changes" : "Saved"}
          </Badge>
        }
      />
    </div>
  )
}

function PropertyRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="truncate text-right text-sm">{value}</span>
    </div>
  )
}

function JsonProperties({
  tab,
  onPrettifyJson,
}: {
  tab: OpenTab
  onPrettifyJson: (path: string, formatted: string) => void
}) {
  let parsed: unknown = null
  let valid = true
  let parseError = ""
  try {
    parsed = JSON.parse(tab.content)
  } catch (error) {
    valid = false
    parseError = error instanceof Error ? error.message : "Invalid JSON"
  }

  const topLevelKeys =
    valid && parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? Object.keys(parsed as Record<string, unknown>)
      : []

  return (
    <div className="flex flex-col gap-4 text-sm">
      <FileBasics tab={tab} />
      <Separator />
      <div className="flex items-center gap-2">
        <HugeiconsIcon
          icon={valid ? CheckmarkCircle02Icon : AlertCircleIcon}
          size={16}
          strokeWidth={2}
          className={valid ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}
        />
        <span className={valid ? "text-sm" : "text-sm text-destructive"}>
          {valid ? "Valid JSON" : `Invalid JSON: ${parseError}`}
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={!valid}
        onClick={() => {
          if (!valid) return
          onPrettifyJson(tab.path, `${JSON.stringify(parsed, null, 2)}\n`)
        }}
      >
        <HugeiconsIcon icon={SparklesIcon} size={14} strokeWidth={2} />
        Prettify
      </Button>
      {valid ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">Top-level keys ({topLevelKeys.length})</span>
          {topLevelKeys.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {topLevelKeys.map((key) => (
                <li key={key} className="truncate rounded-md bg-muted px-2 py-1 font-mono text-xs">
                  {key}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">No top-level keys (array or scalar root).</p>
          )}
        </div>
      ) : null}
    </div>
  )
}

function ImageProperties({ reportId, tab }: { reportId: string; tab: OpenTab }) {
  // Reset dimensions synchronously during render when the selected file
  // changes (the React-endorsed "adjusting state on prop change" pattern),
  // instead of calling setState directly inside an effect body.
  const [dimensionsForPath, setDimensionsForPath] = useState(tab.path)
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null)
  if (dimensionsForPath !== tab.path) {
    setDimensionsForPath(tab.path)
    setDimensions(null)
  }
  const [draft, setDraft] = useState<ImagePropertiesDraft>({ altText: "", displayWidth: "" })

  useEffect(() => {
    if (!tab.isBinary) return
    const img = new Image()
    img.onload = () => setDimensions({ width: img.naturalWidth, height: img.naturalHeight })
    img.src = `/reports/${reportId}/${tab.path}`
  }, [reportId, tab.path, tab.isBinary])

  const format = tab.fileType === "image" ? (tab.path.split(".").pop() ?? "").toUpperCase() : "—"

  return (
    <div className="flex flex-col gap-4 text-sm">
      <FileBasics tab={tab} />
      <Separator />
      <div className="flex flex-col gap-3">
        <PropertyRow
          label="Dimensions"
          value={dimensions ? `${dimensions.width} × ${dimensions.height}px` : "Loading…"}
        />
        <PropertyRow label="Format" value={format} />
      </div>
      <Separator />
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          Alt text and display width are session-only for now — the contract has no persisted
          slot for image metadata yet.
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor="rs-alt-text" className="text-xs">
            Alt text
          </Label>
          <Input
            id="rs-alt-text"
            value={draft.altText}
            onChange={(e) => setDraft((d) => ({ ...d, altText: e.target.value }))}
            placeholder="Describe this image"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="rs-display-width" className="text-xs">
            Display width
          </Label>
          <Input
            id="rs-display-width"
            value={draft.displayWidth}
            onChange={(e) => setDraft((d) => ({ ...d, displayWidth: e.target.value }))}
            placeholder="e.g. 120px or 40mm"
          />
        </div>
      </div>
    </div>
  )
}

function PdfProperties({
  reportId,
  tab,
  manifest,
  onManifestSaved,
}: {
  reportId: string
  tab: OpenTab
  manifest: ReportManifest | null
  onManifestSaved: (manifest: ReportManifest) => void
}) {
  const [pagination, setPagination] = useState<PaginationConfig | null>(manifest?.pagination ?? null)
  const [saving, setSaving] = useState(false)

  // Re-sync local draft state when a new manifest arrives (render-time state
  // adjustment, not an effect — avoids the extra cascading render).
  const [syncedManifest, setSyncedManifest] = useState(manifest)
  if (manifest !== syncedManifest) {
    setSyncedManifest(manifest)
    setPagination(manifest?.pagination ?? null)
  }

  if (!manifest || !pagination) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <FileBasics tab={tab} />
        <p className="text-xs text-muted-foreground">
          Report manifest not loaded — pagination settings unavailable.
        </p>
      </div>
    )
  }

  async function handleSave() {
    if (!manifest || !pagination) return
    setSaving(true)
    try {
      const nextManifest: ReportManifest = { ...manifest, pagination }
      const result = await saveReportManifest(reportId, nextManifest)
      if (!result.ok) {
        toast.error("Could not save pagination settings", { description: result.error })
        return
      }
      toast.success("Pagination settings saved")
      onManifestSaved(nextManifest)
    } catch (error) {
      toast.error("Could not save pagination settings", {
        description: error instanceof Error ? error.message : undefined,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      <FileBasics tab={tab} />
      <Separator />
      <div className="flex items-center justify-between">
        <Label className="text-xs">Pagination</Label>
        <Toggle
          pressed={pagination.enabled}
          onPressedChange={(pressed) => setPagination({ ...pagination, enabled: pressed })}
          variant="outline"
          size="sm"
        >
          {pagination.enabled ? "Enabled" : "Disabled"}
        </Toggle>
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs">Page format</Label>
        <Select
          value={pagination.format}
          onValueChange={(value) => setPagination({ ...pagination, format: value as PaginationConfig["format"] })}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PageFormat.options.map((format) => (
              <SelectItem key={format} value={format}>
                {format}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs">Orientation</Label>
        <Select
          value={pagination.orientation}
          onValueChange={(value) =>
            setPagination({ ...pagination, orientation: value as PaginationConfig["orientation"] })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PageOrientation.options.map((orientation) => (
              <SelectItem key={orientation} value={orientation}>
                {orientation}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="rs-margins" className="text-xs">
          Margins
        </Label>
        <Input
          id="rs-margins"
          value={pagination.margins}
          onChange={(e) => setPagination({ ...pagination, margins: e.target.value })}
          placeholder="20mm"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="rs-footer" className="text-xs">
          Footer template
        </Label>
        <Input
          id="rs-footer"
          value={pagination.footer ?? ""}
          onChange={(e) => setPagination({ ...pagination, footer: e.target.value })}
          placeholder="Page {page} of {pages}"
        />
      </div>

      <Button size="sm" disabled={saving} onClick={handleSave}>
        {saving ? "Saving…" : "Save pagination settings"}
      </Button>
    </div>
  )
}

export function PropertiesPanel({
  reportId,
  tab,
  manifest,
  onManifestSaved,
  onPrettifyJson,
}: PropertiesPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b px-3 py-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Properties
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {!tab ? (
          <p className="text-xs text-muted-foreground">Select a file to see its properties.</p>
        ) : tab.fileType === "json" ? (
          <JsonProperties tab={tab} onPrettifyJson={onPrettifyJson} />
        ) : tab.fileType === "image" ? (
          <ImageProperties reportId={reportId} tab={tab} />
        ) : tab.fileType === "pdf" ? (
          <PdfProperties reportId={reportId} tab={tab} manifest={manifest} onManifestSaved={onManifestSaved} />
        ) : (
          <FileBasics tab={tab} />
        )}
      </div>
    </div>
  )
}
