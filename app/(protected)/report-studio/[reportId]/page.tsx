import Link from "next/link"
import { requireAccessPolicy } from "@/lib/auth"
import { sessionSatisfiesPolicy } from "@/lib/rbac/check"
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
import { ReportEditorClient } from "@/components/report-studio/ReportEditorClient"
import { getReportTree } from "@/app/(protected)/report-studio/actions"
import type { GetTreeResponse } from "@/lib/report-studio/contract"

type ReportStudioEditorPageProps = {
  params: Promise<{ reportId: string }>
}

export default async function ReportStudioEditorPage({ params }: ReportStudioEditorPageProps) {
  const session = await requireAccessPolicy(ACCESS_POLICIES.pages.reportStudio)
  const { reportId } = await params

  let tree: GetTreeResponse | null = null
  let loadError: string | undefined

  try {
    tree = await getReportTree(reportId)
  } catch (error) {
    // WP1 may still be landing `getReportTree`; render a placeholder instead
    // of a hard error so the editor shell stays reviewable during parallel dev.
    loadError = error instanceof Error ? error.message : "Could not load report"
  }

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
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
                <BreadcrumbPage className="line-clamp-1">{tree?.manifest?.name ?? reportId}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>

      {tree ? (
        <ReportEditorClient
          reportId={tree.reportId}
          root={tree.root}
          manifest={tree.manifest}
          canWrite={sessionSatisfiesPolicy(session, ACCESS_POLICIES.actions.reportStudioWrite)}
          canExport={sessionSatisfiesPolicy(session, ACCESS_POLICIES.actions.reportStudioExport)}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-2 px-4 py-16 text-center">
          <p className="text-sm font-medium text-foreground">Could not load this report</p>
          <p className="text-sm text-muted-foreground">{loadError}</p>
        </div>
      )}
    </div>
  )
}
