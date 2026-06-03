import { listWorkflowAudiences, listWorkflows } from '@/app/actions/workflow_actions';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { WorkflowListClient } from '@/components/workflows/WorkflowListClient';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

export default async function WorkflowsPage() {
  await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
  const [workflows, audiences] = await Promise.all([
    listWorkflows(),
    listWorkflowAudiences(),
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SiteHeader breadcrumbs={[
        { label: 'Workflows', href: '/workflows' },
      ]} />

      <div className="flex min-h-0 flex-1 overflow-auto p-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col">
          <WorkflowListClient workflows={workflows} hasAudiences={audiences.length > 0} />
        </div>
      </div>
    </div>
  );
}
