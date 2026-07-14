import { notFound } from "next/navigation";
import Link from "next/link";
import { getWorkflowEditorCatalogs, getWorkflowForEditor, listWorkflowRuns } from "@/app/actions/workflow_actions";
import { WorkflowEditorClient } from "@/components/workflows/WorkflowEditorClient";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

type WorkflowEditorPageProps = {
    params: Promise<{ id: string }>;
};

export default async function WorkflowEditorPage({ params }: WorkflowEditorPageProps) {
    await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
    const { id } = await params;

    const response = await getWorkflowForEditor({ workflowId: id });
    if (!response.success) {
        notFound();
    }

    const [catalogs, runsResponse] = await Promise.all([
        getWorkflowEditorCatalogs(),
        listWorkflowRuns({ workflowId: id }),
    ]);

    return (
        <div className="flex min-h-0 flex-1 flex-col bg-background">
            <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background">
                <div className="flex flex-1 items-center gap-2 px-3">
                    <SidebarTrigger />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/workflows">Workflows</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage className="line-clamp-1">
                                    {response.data.name}
                                </BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>
            <WorkflowEditorClient
                workflowId={response.data.id}
                initialName={response.data.name}
                initialDescription={response.data.description}
                initialDefinition={response.data.definition}
                initialEditorState={response.data.editorState}
                initialStatus={response.data.status}
                initialVersion={response.data.version}
                catalogs={catalogs}
                initialRuns={runsResponse.success ? runsResponse.data : []}
            />
        </div>
    );
}
