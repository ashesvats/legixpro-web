"use client"

/**
 * Report Studio — Library list + "New report" dialog (plan §0).
 */

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon, AlertCircleIcon, CheckmarkCircle02Icon, FolderOpenIcon } from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { createReport } from "@/app/(protected)/report-studio/actions"
import type { ReportSummary } from "@/lib/report-studio/contract"

export interface ReportLibraryClientProps {
  reports: ReportSummary[]
  loadError?: string
}

export function ReportLibraryClient({ reports, loadError }: ReportLibraryClientProps) {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate() {
    if (!name.trim() || creating) return
    setCreating(true)
    setError(null)
    try {
      const result = await createReport({ name: name.trim() })
      if (!result.ok || !result.id) {
        setError(result.error ?? "Could not create report")
        return
      }
      setDialogOpen(false)
      setName("")
      router.push(`/report-studio/${result.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create report")
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-medium text-foreground">Report Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Author files-based reports with Nunjucks templates and generate paginated PDFs.
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <HugeiconsIcon icon={Add01Icon} strokeWidth={2} size={18} />
          New report
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-xl border border-dashed px-4 py-8 text-sm text-destructive">
          {loadError}
        </div>
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Id</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No reports yet. Create one to open the editor.
                  </TableCell>
                </TableRow>
              ) : null}
              {reports.map((report) => (
                <TableRow key={report.id}>
                  <TableCell className="font-medium">{report.name}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{report.id}</TableCell>
                  <TableCell>
                    <Badge variant={report.valid ? "outline" : "destructive"}>
                      <HugeiconsIcon
                        icon={report.valid ? CheckmarkCircle02Icon : AlertCircleIcon}
                        size={12}
                        strokeWidth={2}
                      />
                      {report.valid ? "Valid" : "Invalid manifest"}
                    </Badge>
                  </TableCell>
                  <TableCell>{report.updatedAt ? new Date(report.updatedAt).toLocaleString() : "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/report-studio/${report.id}`}>
                        <HugeiconsIcon icon={FolderOpenIcon} size={14} strokeWidth={2} />
                        Open
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New report</DialogTitle>
            <DialogDescription>
              Creates a report folder under public/reports with a starter main.njk, data.json, and
              report.json.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="rs-report-name">Report name</Label>
            <Input
              id="rs-report-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Customer Statement"
              autoFocus
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button disabled={creating || !name.trim()} onClick={handleCreate}>
              {creating ? "Creating…" : "Create report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
