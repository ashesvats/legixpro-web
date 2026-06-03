import {
  listWorkflowDocumentDefinitions,
  listWorkflowStatementTemplateOptions,
  listWorkflowStorageFolderOptions,
} from '@/app/actions/workflow_actions';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { WorkflowDocumentsPanel } from '@/components/workflows/WorkflowDocumentsPanel';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

type WorkflowDocumentsPageProps = {
  searchParams: Promise<{
    documentId?: string;
  }>;
};

export default async function WorkflowDocumentsPage({ searchParams }: WorkflowDocumentsPageProps) {
  await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
  const query = await searchParams;
  const [documents, templates, folders] = await Promise.all([
    listWorkflowDocumentDefinitions(),
    listWorkflowStatementTemplateOptions(),
    listWorkflowStorageFolderOptions(),
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SiteHeader breadcrumbs={[
        { label: 'Workflows', href: '/workflows' },
        { label: 'Documents', href: '/workflows/documents' },
      ]} />

      <div className="flex min-h-0 flex-1 overflow-hidden p-6">
        <WorkflowDocumentsPanel
          documents={documents}
          statementTemplates={templates}
          storageFolders={folders}
          selectedDocumentId={query.documentId}
        />
      </div>
    </div>
  );
}
