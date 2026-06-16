import { notFound } from 'next/navigation';
import {
  getWorkflowForEditor,
  listWorkflowCustomerFilterOptions,
  listWorkflowTransactionFilterOptions,
  listWorkflowStatementTemplateOptions,
  listWorkflowStorageFolderOptions,
  listWorkflowEmailTemplateOptions,
  listWorkflowSmsTemplateOptions,
} from '@/app/actions/workflow_actions';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { WorkflowEditorClient } from '@/components/workflows/WorkflowEditorClient';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

type WorkflowEditorPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function WorkflowEditorPage({ params }: WorkflowEditorPageProps) {
  await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
  const { id } = await params;
  
  const [workflowResponse, customerFilters, transactionFilters, statementTemplates, storageFolders, emailTemplates, smsTemplates] = await Promise.all([
    getWorkflowForEditor({ workflowId: id }),
    listWorkflowCustomerFilterOptions(),
    listWorkflowTransactionFilterOptions(),
    listWorkflowStatementTemplateOptions(),
    listWorkflowStorageFolderOptions(),
    listWorkflowEmailTemplateOptions(),
    listWorkflowSmsTemplateOptions(),
  ]);

  if (!workflowResponse.success) {
    notFound();
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SiteHeader breadcrumbs={[
        { label: 'Workflows', href: '/workflows' },
        { label: workflowResponse.data.name },
      ]} />

      <div className="flex min-h-0 flex-1 overflow-auto p-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col">
          <WorkflowEditorClient
            key={`${workflowResponse.data.id}-${workflowResponse.data.version}-${workflowResponse.data.status}`}
            workflow={workflowResponse.data}
            customerFilters={customerFilters}
            transactionFilters={transactionFilters}
            statementTemplates={statementTemplates}
            storageFolders={storageFolders}
            emailTemplates={emailTemplates}
            smsTemplates={smsTemplates}
          />
        </div>
      </div>
    </div>
  );
}
