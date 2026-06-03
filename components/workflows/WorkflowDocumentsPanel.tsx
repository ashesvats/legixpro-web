'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  createWorkflowDocumentDefinition,
  updateWorkflowDocumentDefinition,
  type WorkflowDocumentDefinitionListItem,
  type WorkflowStatementTemplateOption,
  type WorkflowStorageFolderOption,
} from '@/app/actions/workflow_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type WorkflowDocumentsPanelProps = {
  documents: WorkflowDocumentDefinitionListItem[];
  statementTemplates: WorkflowStatementTemplateOption[];
  storageFolders: WorkflowStorageFolderOption[];
  selectedDocumentId?: string;
};

export function WorkflowDocumentsPanel({
  documents,
  statementTemplates,
  storageFolders,
  selectedDocumentId,
}: WorkflowDocumentsPanelProps) {
  const router = useRouter();
  const initialDocument = documents.find((document) => document.id === (selectedDocumentId ?? documents[0]?.id)) ?? null;
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(initialDocument?.id ?? null);
  const [name, setName] = useState(initialDocument?.name ?? '');
  const [description, setDescription] = useState(initialDocument?.description ?? '');
  const [statementTemplateId, setStatementTemplateId] = useState(initialDocument?.statementTemplateId ?? statementTemplates[0]?.id ?? '');
  const [storageFolderNodeId, setStorageFolderNodeId] = useState(initialDocument?.storageFolderNodeId ?? 'none');
  const [filenamePattern, setFilenamePattern] = useState(initialDocument?.filenamePattern ?? 'statement-{{customer.uid}}-{{statement.period}}.pdf');
  const [linkTtlDays, setLinkTtlDays] = useState(String(initialDocument?.linkTtlDays ?? 30));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === activeDocumentId) ?? null,
    [activeDocumentId, documents],
  );

  const resetForm = (document: WorkflowDocumentDefinitionListItem | null) => {
    setName(document?.name ?? '');
    setDescription(document?.description ?? '');
    setStatementTemplateId(document?.statementTemplateId ?? statementTemplates[0]?.id ?? '');
    setStorageFolderNodeId(document?.storageFolderNodeId ?? 'none');
    setFilenamePattern(document?.filenamePattern ?? 'statement-{{customer.uid}}-{{statement.period}}.pdf');
    setLinkTtlDays(String(document?.linkTtlDays ?? 30));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    const payload = {
      name,
      description,
      statementTemplateId,
      outputFormat: 'PDF' as const,
      storageFolderNodeId: storageFolderNodeId === 'none' ? null : storageFolderNodeId,
      filenamePattern,
      linkTtlDays: Number(linkTtlDays),
    };

    const response = selectedDocument
      ? await updateWorkflowDocumentDefinition({
          documentDefinitionId: selectedDocument.id,
          ...payload,
        })
      : await createWorkflowDocumentDefinition(payload);

    setIsSubmitting(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    toast.success(selectedDocument ? 'Workflow document updated.' : 'Workflow document created.');
    setActiveDocumentId(response.data.id);
    router.replace(`/workflows/documents?documentId=${response.data.id}`);
    router.refresh();
  };

  return (
    <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className="min-h-0 rounded-xl border bg-card">
        <div className="border-b px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium">Workflow Documents</h2>
              <p className="text-xs text-muted-foreground">Published statement templates wrapped as reusable documents.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveDocumentId(null);
                resetForm(null);
              }}
            >
              New
            </Button>
          </div>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto p-3">
          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              No workflow documents yet.
            </div>
          ) : null}

          {documents.map((document) => {
            const isActive = document.id === activeDocumentId;

            return (
              <button
                key={document.id}
                type="button"
                onClick={() => {
                  setActiveDocumentId(document.id);
                  resetForm(document);
                  router.replace(`/workflows/documents?documentId=${document.id}`);
                }}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border px-3 py-3 text-left transition-colors',
                  isActive ? 'border-primary bg-primary/5' : 'hover:bg-accent/40',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{document.name}</span>
                  <Badge variant="secondary">{document.outputFormat}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{document.statementTemplateName}</p>
                <p className="truncate text-xs text-muted-foreground">{document.filenamePattern}</p>
              </button>
            );
          })}
        </div>
      </aside>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col rounded-xl border bg-card">
        <div className="border-b px-6 py-5">
          <h2 className="text-lg font-medium">{selectedDocument ? 'Edit Document' : 'Create Document'}</h2>
          <p className="text-sm text-muted-foreground">
            Choose a published statement template and define how the future runner should treat the generated output.
          </p>
        </div>

        <div className="flex flex-col gap-5 px-6 py-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="workflow-document-name">Name</Label>
              <Input
                id="workflow-document-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Monthly statement PDF"
                required
              />
            </div>

            <div className="grid gap-2">
              <Label>Published Statement Template</Label>
              <Select value={statementTemplateId} onValueChange={setStatementTemplateId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select statement template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {statementTemplates.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-2">
              <Label>Storage Folder</Label>
              <Select value={storageFolderNodeId} onValueChange={setStorageFolderNodeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select folder" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">No folder selected</SelectItem>
                    {storageFolders.map((folder) => (
                      <SelectItem key={folder.id} value={folder.id}>
                        {folder.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="workflow-document-ttl">Link TTL (days)</Label>
              <Input
                id="workflow-document-ttl"
                value={linkTtlDays}
                onChange={(event) => setLinkTtlDays(event.target.value)}
                inputMode="numeric"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="workflow-document-filename">Filename Pattern</Label>
            <Input
              id="workflow-document-filename"
              value={filenamePattern}
              onChange={(event) => setFilenamePattern(event.target.value)}
              placeholder="statement-{{customer.uid}}-{{statement.period}}.pdf"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="workflow-document-description">Notes</Label>
            <Textarea
              id="workflow-document-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the intended use for this reusable document definition."
              rows={4}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : selectedDocument ? 'Save Document' : 'Create Document'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
