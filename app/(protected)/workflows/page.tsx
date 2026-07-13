import { listWorkflows } from "@/app/actions/workflow_actions";
import { AppHeader } from "@/components/shared/AppHeader";
import { WorkflowListClient } from "@/components/workflows/WorkflowListClient";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

export default async function WorkflowsPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
    const workflows = await listWorkflows();

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WorkflowListClient workflows={workflows} />
            </main>
        </div>
    );
}
