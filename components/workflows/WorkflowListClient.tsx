'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { createWorkflow, type WorkflowListItem } from '@/app/actions/workflow_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type WorkflowListClientProps = {
  workflows: WorkflowListItem[];
  hasAudiences: boolean;
};

const statusLabelMap = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  active: 'Active',
  archived: 'Archived',
} as const;

const statusVariantMap = {
  draft: 'secondary',
  pending_approval: 'outline',
  active: 'default',
  archived: 'outline',
} as const satisfies Record<WorkflowListItem['status'], 'secondary' | 'outline' | 'default'>;

export function WorkflowListClient({ workflows, hasAudiences }: WorkflowListClientProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!hasAudiences || isCreating) {
      return;
    }

    setIsCreating(true);
    const response = await createWorkflow({
      name: name.trim() || 'Untitled Workflow',
      description,
    });
    setIsCreating(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    toast.success('Workflow created.');
    router.push(`/workflows/${response.data.id}/edit`);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">Workflows</h1>
        <p className="text-sm text-muted-foreground">
          Compose reusable audiences, statement documents, and communication templates into workflow definitions.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium">Create Workflow</h2>
            <p className="text-xs text-muted-foreground">
              Start a new draft workflow. Create at least one workflow audience first.
            </p>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Monthly statement delivery"
            />
            <Input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional description"
            />
            <Button type="submit" disabled={!hasAudiences || isCreating}>
              {isCreating ? 'Creating...' : 'Create Workflow'}
            </Button>
          </div>

          {!hasAudiences ? (
            <p className="text-sm text-amber-600">
              Create a workflow audience in <Link href="/workflows/audiences" className="underline">Workflow Audiences</Link> before creating a workflow.
            </p>
          ) : null}
        </div>
      </form>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead>Updated By</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workflows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No workflows yet. Create the first one to begin composing a reusable flow.
                </TableCell>
              </TableRow>
            ) : null}

            {workflows.map((workflow) => (
              <TableRow key={workflow.id}>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">{workflow.name}</span>
                    {workflow.description ? (
                      <span className="text-xs text-muted-foreground">{workflow.description}</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariantMap[workflow.status]}>{statusLabelMap[workflow.status]}</Badge>
                </TableCell>
                <TableCell>{workflow.triggerType === 'SCHEDULE' ? 'Scheduled' : 'Manual'}</TableCell>
                <TableCell>v{workflow.version}</TableCell>
                <TableCell>{format(workflow.updatedAt, 'MMM d, yyyy')}</TableCell>
                <TableCell>{workflow.updatedBy}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/workflows/${workflow.id}/edit`}>Open</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
