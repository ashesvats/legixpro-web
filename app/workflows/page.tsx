import Link from "next/link";
import { listTemplates } from "@/app/actions/template_actions";
import { AppHeader } from "@/components/shared/AppHeader";
import { WorkflowModuleClient } from "@/components/workflows/WorkflowModuleClient";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

export default async function WorkflowsPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.dashboard);
    const templates = await listTemplates()
        .then((items) =>
            items.map((template) => ({
                id: template.id,
                name: template.name,
                labels: template.labels,
                status: template.status,
            })),
        )
        .catch(() => []);

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="min-h-0 flex-1 border-b bg-background/95 px-4 py-1 backdrop-blur supports-backdrop-filter:bg-background/80">
                <div className="mx-auto w-full">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/dashboard">Dashboard</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Workflows</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WorkflowModuleClient templates={templates} />
            </div>
        </div>
    );
}