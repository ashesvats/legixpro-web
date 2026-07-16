import Link from "next/link"
import { requireAccessPolicy } from "@/lib/auth"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { ReportCreateClient } from "@/components/report-studio/ReportCreateClient"
import { listReportTemplates } from "@/app/(protected)/report-studio/actions"
import type { ReportTemplateSummary } from "@/lib/report-studio/contract"

export default async function NewReportPage() {
  // Creating a report is authoring, so this screen is gated on manage — not on
  // the read policy that opens the Library.
  await requireAccessPolicy(ACCESS_POLICIES.actions.reportStudioWrite)

  let templates: ReportTemplateSummary[] = []
  let loadError: string | undefined

  try {
    templates = await listReportTemplates()
  } catch (error) {
    // Blank and Import still work without the template root, so degrade to
    // those rather than failing the whole screen.
    loadError = error instanceof Error ? error.message : "Could not load templates"
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background">
        <div className="flex flex-1 items-center gap-2 px-3">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/report-studio">Report Studio</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="line-clamp-1">New report</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
        <ReportCreateClient templates={templates} loadError={loadError} />
      </main>
    </div>
  )
}
