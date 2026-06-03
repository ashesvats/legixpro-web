'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
    createCustomerFilter,
    updateCustomerFilter,
    type CustomerFilterListItem,
} from '@/app/actions/customer_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCustomerFilters } from '@/components/customers/useCustomerFilters';
import { cn } from '@/lib/utils';
import { Add01Icon, Alert02Icon, FilterHorizontalIcon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

const DEFAULT_FILTER_DEFINITION = JSON.stringify(
    {
        version: 1,
        root: {
            type: 'group',
            operator: 'and',
            conditions: [
                {
                    type: 'boolean',
                    field: 'mobileOpted',
                    operator: 'is',
                    value: true,
                },
                {
                    type: 'labels',
                    operator: 'hasAnyOf',
                    labelIds: [],
                },
                {
                    type: 'date',
                    field: 'createdAt',
                    operator: 'between',
                    value: {
                        from: '2026-01-01',
                        to: '2026-01-31',
                    },
                },
            ],
        },
    },
    null,
    2,
);

type CustomerFiltersPanelProps = {
    filters: CustomerFilterListItem[];
    selectedFilterId?: string;
};

function formatDefinition(definition: CustomerFilterListItem['definition']): string {
    return JSON.stringify(definition, null, 2);
}

type CustomerFilterEditorProps = {
    selectedFilter: CustomerFilterListItem | null;
    onSelectFilter: (filterId: string | null) => void;
};

function CustomerFilterEditor({ selectedFilter, onSelectFilter }: CustomerFilterEditorProps) {
    const router = useRouter();
    const [name, setName] = useState(selectedFilter?.name ?? '');
    const [description, setDescription] = useState(selectedFilter?.description ?? '');
    const [definition, setDefinition] = useState(
        selectedFilter ? formatDefinition(selectedFilter.definition) : DEFAULT_FILTER_DEFINITION,
    );
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);
        setError(null);

        const input = {
            name,
            description,
            definition,
        };

        const result = selectedFilter
            ? await updateCustomerFilter({
                filterId: selectedFilter.id,
                ...input,
            })
            : await createCustomerFilter(input);

        if (!result.success) {
            setError(result.error);
            setIsSubmitting(false);
            return;
        }

        toast.success(selectedFilter ? 'Customer filter updated.' : 'Customer filter created.');
        onSelectFilter(result.data.id);
        router.refresh();
        setIsSubmitting(false);
    };

    return (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <div className="grid gap-4">
                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} data-icon="alert" />
                            <AlertTitle>Unable to save filter</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-name">Name</Label>
                        <Input
                            id="customer-filter-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Mobile customers with onboarding labels"
                            required
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-description">Description</Label>
                        <Input
                            id="customer-filter-description"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            placeholder="Optional context for other users"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-definition">Filter JSON</Label>
                        <Textarea
                            id="customer-filter-definition"
                            value={definition}
                            onChange={(event) => setDefinition(event.target.value)}
                            className="min-h-120 font-mono text-xs"
                            spellCheck={false}
                        />
                        <p className="text-xs text-muted-foreground">
                            Supported fields currently cover opt-ins, label operators, and created or updated date rules with nested and/or groups.
                        </p>
                    </div>

                    {selectedFilter ? (
                        <div className="rounded-xl bg-muted/50 p-3 text-sm text-foreground">
                            <p className="font-medium">Current Summary</p>
                            <p className="mt-1 text-muted-foreground">{selectedFilter.summary}</p>
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="flex shrink-0 items-center justify-between border-t px-6 py-4">
                <p className="text-xs text-muted-foreground">
                    {selectedFilter
                        ? selectedFilter.updatedByName
                            ? `Last updated ${dateFormatter.format(new Date(selectedFilter.updatedAt))} by ${selectedFilter.updatedByName}`
                            : `Last updated ${dateFormatter.format(new Date(selectedFilter.updatedAt))}`
                        : 'New filters are saved immediately to the shared customer filters list.'}
                </p>

                <Button type="submit" className="rounded-xl" disabled={isSubmitting}>
                    <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                    {isSubmitting ? 'Saving…' : selectedFilter ? 'Save Changes' : 'Create Filter'}
                </Button>
            </div>
        </form>
    );
}

export function CustomerFiltersPanel({ filters, selectedFilterId }: CustomerFiltersPanelProps) {
    const {
        filterQuery,
        setFilterQuery,
        visibleFilters,
        selectedFilter,
        updateSelectedFilter,
    } = useCustomerFilters({ filters, selectedFilterId });

    return (
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border bg-card">
            <aside className="flex h-full w-80 shrink-0 flex-col border-r bg-background/60">
                <div className="flex shrink-0 flex-col gap-4 border-b p-5">
                    <div className="space-y-1">
                        <h2 className="text-base font-semibold">Customer Filters</h2>
                        <p className="text-xs text-muted-foreground">
                            Select a saved filter to edit it, or start a new one from the left sidebar.
                        </p>
                    </div>

                    <Button type="button" className="w-full rounded-xl" onClick={() => updateSelectedFilter(null)}>
                        <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                        New Filter
                    </Button>

                    <div className="relative">
                        <HugeiconsIcon
                            icon={Search01Icon}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            value={filterQuery}
                            onChange={(event) => setFilterQuery(event.target.value)}
                            placeholder="Search filters"
                            className="rounded-xl pl-10"
                        />
                    </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    <div className="space-y-2">
                        {visibleFilters.length > 0 ? visibleFilters.map((filter) => {
                            const isSelected = selectedFilter?.id === filter.id;

                            return (
                                <Button
                                    key={filter.id}
                                    type="button"
                                    variant="ghost"
                                    className={cn(
                                        'h-auto w-full justify-start rounded-xl px-3 py-3 text-left',
                                        isSelected && 'bg-primary/10 text-primary hover:bg-primary/10',
                                    )}
                                    onClick={() => updateSelectedFilter(filter.id)}
                                >
                                    <div className="flex w-full min-w-0 items-start gap-3">
                                        <div className="pt-0.5">
                                            {isSelected ? (
                                                <HugeiconsIcon icon={Tick02Icon} size={16} />
                                            ) : (
                                                <HugeiconsIcon icon={FilterHorizontalIcon} size={16} className="text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="truncate font-medium">{filter.name}</span>
                                                <Badge variant="secondary">v{filter.definition.version}</Badge>
                                            </div>
                                            {filter.description ? (
                                                <p className="line-clamp-2 text-xs text-muted-foreground">{filter.description}</p>
                                            ) : null}
                                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                <span>{filter.customerCount} customers</span>
                                                <span>Updated {dateFormatter.format(new Date(filter.updatedAt))}</span>
                                            </div>
                                        </div>
                                    </div>
                                </Button>
                            );
                        }) : (
                            <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                                No saved filters match the current search.
                            </div>
                        )}
                    </div>
                </div>
            </aside>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <div className="flex shrink-0 flex-col gap-3 border-b px-6 py-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                        <h2 className="text-base font-semibold">
                            {selectedFilter ? 'Edit Customer Filter' : 'Create Customer Filter'}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {selectedFilter
                                ? 'Adjust the saved filter definition and keep the customer segment in sync.'
                                : 'Create a new reusable customer filter based on the JSON rule definition.'}
                        </p>
                    </div>

                    {selectedFilter ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">v{selectedFilter.definition.version}</Badge>
                            <Badge variant="outline">{selectedFilter.customerCount} customers</Badge>
                        </div>
                    ) : null}
                </div>

                <CustomerFilterEditor
                    key={selectedFilter?.id ?? 'new-filter'}
                    selectedFilter={selectedFilter}
                    onSelectFilter={updateSelectedFilter}
                />
            </div>
        </div>
    );
}