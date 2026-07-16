import { requireAccessPolicy } from "@/lib/auth"
import { ACCESS_POLICIES } from "@/lib/rbac/policies"
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { ReportLibraryClient } from "@/components/report-studio/ReportLibraryClient"
import { listReports } from "@/app/(protected)/report-studio/actions"
import type { ReportSummary } from "@/lib/report-studio/contract"

export default async function ReportStudioPage() {
  await requireAccessPolicy(ACCESS_POLICIES.pages.reportStudio)

  let reports: ReportSummary[] = []
  let loadError: string | undefined

  try {
    reports = await listReports()
  } catch (error) {
    // WP1 (foundation & storage) may still be landing `listReports`; render
    // the shell instead of a hard 500 so the editor UI stays reviewable.
    loadError = error instanceof Error ? error.message : "Could not load reports"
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
                <BreadcrumbPage className="line-clamp-1">Report Studio</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
        <ReportLibraryClient reports={reports} loadError={loadError} />
      </main>
    </div>
  )
}
