import { listCustomerFilters } from '@/app/actions/customer_actions';
import { listTransactionFilters } from '@/app/actions/transactions_actions';
import { listWorkflowAudiences } from '@/app/actions/workflow_actions';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { WorkflowAudiencesPanel } from '@/components/workflows/WorkflowAudiencesPanel';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

type WorkflowAudiencesPageProps = {
  searchParams: Promise<{
    audienceId?: string;
  }>;
};

export default async function WorkflowAudiencesPage({ searchParams }: WorkflowAudiencesPageProps) {
  await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
  const query = await searchParams;
  const [audiences, customerFilters, transactionFilters] = await Promise.all([
    listWorkflowAudiences(),
    listCustomerFilters(),
    listTransactionFilters(),
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SiteHeader breadcrumbs={[
        { label: 'Workflows', href: '/workflows' },
        { label: 'Audiences', href: '/workflows/audiences' },
      ]} />

      <div className="flex min-h-0 flex-1 overflow-hidden p-6">
        <WorkflowAudiencesPanel
          audiences={audiences}
          customerFilters={customerFilters}
          transactionFilters={transactionFilters}
          selectedAudienceId={query.audienceId}
        />
      </div>
    </div>
  );
}
