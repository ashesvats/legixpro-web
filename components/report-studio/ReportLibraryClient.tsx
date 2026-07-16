"use client"

/**
 * Report Studio — Library list (plan §0).
 *
 * Creating a report moved to its own screen (`/report-studio/new`) once there
 * was more than one way to start one — blank, from a template, or from an
 * archive. This list opens and exports what already exists.
 */

import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  Download01Icon,
  FolderOpenIcon,
} from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { ReportSummary } from "@/lib/report-studio/contract"

export interface ReportLibraryClientProps {
  reports: ReportSummary[]
  loadError?: string
}

export function ReportLibraryClient({ reports, loadError }: ReportLibraryClientProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-medium text-foreground">Report Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Author files-based reports with Nunjucks templates and generate paginated PDFs.
          </p>
        </div>
        <Button asChild>
          <Link href="/report-studio/new">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} size={18} />
            New report
          </Link>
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
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      {/* A plain link, not fetch(): the browser streams the zip
                          straight to disk with the route's filename. An invalid
                          manifest can't be packed, so the route would 400. */}
                      {report.valid ? (
                        <Button variant="outline" size="sm" asChild>
                          <a href={`/api/report-studio/${report.id}/archive`} download>
                            <HugeiconsIcon icon={Download01Icon} size={14} strokeWidth={2} />
                            Export
                          </a>
                        </Button>
                      ) : null}
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/report-studio/${report.id}`}>
                          <HugeiconsIcon icon={FolderOpenIcon} size={14} strokeWidth={2} />
                          Open
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
