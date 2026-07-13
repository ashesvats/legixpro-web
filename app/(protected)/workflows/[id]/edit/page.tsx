import { notFound } from "next/navigation";
import { getWorkflowEditorCatalogs, getWorkflowForEditor, listWorkflowRuns } from "@/app/actions/workflow_actions";
import { WorkflowEditorClient } from "@/components/workflows/WorkflowEditorClient";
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
        <div className="min-h-full">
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
