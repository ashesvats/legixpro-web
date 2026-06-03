'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { CustomerFilterListItem } from '@/app/actions/customer_actions';
import type { TransactionFilterListItem } from '@/app/actions/transactions_actions';
import {
  createWorkflowAudience,
  updateWorkflowAudience,
  type WorkflowAudienceListItem,
} from '@/app/actions/workflow_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type WorkflowAudiencesPanelProps = {
  audiences: WorkflowAudienceListItem[];
  customerFilters: CustomerFilterListItem[];
  transactionFilters: TransactionFilterListItem[];
  selectedAudienceId?: string;
};

export function WorkflowAudiencesPanel({
  audiences,
  customerFilters,
  transactionFilters,
  selectedAudienceId,
}: WorkflowAudiencesPanelProps) {
  const router = useRouter();
  const initialAudience = audiences.find((audience) => audience.id === (selectedAudienceId ?? audiences[0]?.id)) ?? null;
  const [activeAudienceId, setActiveAudienceId] = useState<string | null>(initialAudience?.id ?? null);
  const [name, setName] = useState(initialAudience?.name ?? '');
  const [description, setDescription] = useState(initialAudience?.description ?? '');
  const [customerFilterId, setCustomerFilterId] = useState(initialAudience?.customerFilterId ?? customerFilters[0]?.id ?? '');
  const [transactionFilterId, setTransactionFilterId] = useState<string>(initialAudience?.transactionFilterId ?? 'none');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedAudience = useMemo(
    () => audiences.find((audience) => audience.id === activeAudienceId) ?? null,
    [activeAudienceId, audiences],
  );

  const resetForm = (audience: WorkflowAudienceListItem | null) => {
    setName(audience?.name ?? '');
    setDescription(audience?.description ?? '');
    setCustomerFilterId(audience?.customerFilterId ?? customerFilters[0]?.id ?? '');
    setTransactionFilterId(audience?.transactionFilterId ?? 'none');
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
      customerFilterId,
      transactionFilterId: transactionFilterId === 'none' ? null : transactionFilterId,
    };

    const response = selectedAudience
      ? await updateWorkflowAudience({
          audienceId: selectedAudience.id,
          ...payload,
        })
      : await createWorkflowAudience(payload);

    setIsSubmitting(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    toast.success(selectedAudience ? 'Workflow audience updated.' : 'Workflow audience created.');
    setActiveAudienceId(response.data.id);
    router.replace(`/workflows/audiences?audienceId=${response.data.id}`);
    router.refresh();
  };

  return (
    <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className="min-h-0 rounded-xl border bg-card">
        <div className="border-b px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium">Workflow Audiences</h2>
              <p className="text-xs text-muted-foreground">Reusable saved recipient segments.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveAudienceId(null);
                resetForm(null);
              }}
            >
              New
            </Button>
          </div>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto p-3">
          {audiences.length === 0 ? (
            <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              No workflow audiences yet.
            </div>
          ) : null}

          {audiences.map((audience) => {
            const isActive = audience.id === activeAudienceId;

            return (
              <button
                key={audience.id}
                type="button"
                onClick={() => {
                  setActiveAudienceId(audience.id);
                  resetForm(audience);
                  router.replace(`/workflows/audiences?audienceId=${audience.id}`);
                }}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border px-3 py-3 text-left transition-colors',
                  isActive ? 'border-primary bg-primary/5' : 'hover:bg-accent/40',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{audience.name}</span>
                  <Badge variant="outline">{audience.customerCount} customers</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{audience.customerFilterName}</p>
                {audience.transactionFilterName ? (
                  <p className="text-xs text-muted-foreground">Txn: {audience.transactionFilterName}</p>
                ) : null}
              </button>
            );
          })}
        </div>
      </aside>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col rounded-xl border bg-card">
        <div className="border-b px-6 py-5">
          <h2 className="text-lg font-medium">{selectedAudience ? 'Edit Audience' : 'Create Audience'}</h2>
          <p className="text-sm text-muted-foreground">
            Bind an existing customer filter and optional transaction filter into a reusable workflow audience.
          </p>
        </div>

        <div className="flex flex-col gap-5 px-6 py-6">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="workflow-audience-name">Name</Label>
              <Input
                id="workflow-audience-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Active credit card customers"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-2">
              <Label>Customer Filter</Label>
              <Select value={customerFilterId} onValueChange={setCustomerFilterId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select customer filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {customerFilters.map((filter) => (
                      <SelectItem key={filter.id} value={filter.id}>
                        {filter.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {customerFilters.find((filter) => filter.id === customerFilterId)?.summary ? (
                <p className="text-xs text-muted-foreground">
                  {customerFilters.find((filter) => filter.id === customerFilterId)?.summary}
                </p>
              ) : null}
            </div>

            <div className="grid gap-2">
              <Label>Transaction Filter</Label>
              <Select value={transactionFilterId} onValueChange={setTransactionFilterId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select transaction filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">No transaction filter</SelectItem>
                    {transactionFilters.map((filter) => (
                      <SelectItem key={filter.id} value={filter.id}>
                        {filter.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {transactionFilterId !== 'none' && transactionFilters.find((filter) => filter.id === transactionFilterId)?.summary ? (
                <p className="text-xs text-muted-foreground">
                  {transactionFilters.find((filter) => filter.id === transactionFilterId)?.summary}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="workflow-audience-notes">Notes</Label>
            <Textarea
              id="workflow-audience-notes"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Explain how this audience should be reused."
              rows={4}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : selectedAudience ? 'Save Audience' : 'Create Audience'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
