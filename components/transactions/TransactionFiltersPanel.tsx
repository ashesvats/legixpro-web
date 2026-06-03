'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { CustomerFilterListItem } from '@/app/actions/customer_actions';
import {
    createTransactionFilter,
    updateTransactionFilter,
    type TransactionFilterListItem,
} from '@/app/actions/transactions_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTransactionFilters } from '@/components/transactions/useTransactionFilters';
import {
    createDefaultTransactionFilterDefinition,
    type TransactionFilterDateOperator,
    type TransactionFilterDefinition,
} from '@/components/transactions/transaction-filters';
import { cn } from '@/lib/utils';
import { Add01Icon, Alert02Icon, FilterHorizontalIcon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

type TransactionFiltersPanelProps = {
    filters: TransactionFilterListItem[];
    customerFilters: CustomerFilterListItem[];
    selectedFilterId?: string;
};

type DateEditorState = {
    operator: TransactionFilterDateOperator;
    fromDate: string;
    toDate: string;
};

function toDateInputValue(value: string): string {
    return value.slice(0, 10);
}

function getDateEditorState(definition: TransactionFilterDefinition): DateEditorState {
    const condition = definition.transactionDate;

    if (condition.operator === 'between') {
        return {
            operator: condition.operator,
            fromDate: toDateInputValue(condition.value.from),
            toDate: toDateInputValue(condition.value.to),
        };
    }

    return {
        operator: condition.operator,
        fromDate: toDateInputValue(condition.value),
        toDate: toDateInputValue(condition.value),
    };
}

function buildDefinition({ operator, fromDate, toDate }: DateEditorState): TransactionFilterDefinition {
    if (operator === 'between') {
        return {
            version: 1,
            transactionDate: {
                field: 'transactionDate',
                operator,
                value: {
                    from: fromDate,
                    to: toDate,
                },
            },
        };
    }

    return {
        version: 1,
        transactionDate: {
            field: 'transactionDate',
            operator,
            value: operator === 'onOrAfter' ? fromDate : toDate,
        },
    };
}

type TransactionFilterEditorProps = {
    selectedFilter: TransactionFilterListItem | null;
    customerFilters: CustomerFilterListItem[];
    onSelectFilter: (filterId: string | null) => void;
};

function TransactionFilterEditor({ selectedFilter, customerFilters, onSelectFilter }: TransactionFilterEditorProps) {
    const router = useRouter();
    const defaultDefinition = createDefaultTransactionFilterDefinition();
    const initialDateState = getDateEditorState(selectedFilter?.definition ?? defaultDefinition);
    const [name, setName] = useState(selectedFilter?.name ?? '');
    const [description, setDescription] = useState(selectedFilter?.description ?? '');
    const [customerFilterId, setCustomerFilterId] = useState(selectedFilter?.customerFilterId ?? customerFilters[0]?.id ?? '');
    const [customerFilterQuery, setCustomerFilterQuery] = useState('');
    const [dateState, setDateState] = useState<DateEditorState>(initialDateState);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const visibleCustomerFilters = useMemo(() => {
        const query = customerFilterQuery.trim().toLowerCase();
        if (!query) {
            return customerFilters;
        }

        return customerFilters.filter((filter) => {
            return filter.name.toLowerCase().includes(query)
                || filter.description?.toLowerCase().includes(query)
                || filter.summary.toLowerCase().includes(query);
        });
    }, [customerFilters, customerFilterQuery]);

    const selectedCustomerFilter = customerFilters.find((filter) => filter.id === customerFilterId) ?? null;

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);
        setError(null);

        if (!customerFilterId) {
            setError('Select a customer filter before saving.');
            setIsSubmitting(false);
            return;
        }

        const input = {
            name,
            description,
            customerFilterId,
            definition: buildDefinition(dateState),
        };

        const result = selectedFilter
            ? await updateTransactionFilter({
                filterId: selectedFilter.id,
                ...input,
            })
            : await createTransactionFilter(input);

        if (!result.success) {
            setError(result.error);
            setIsSubmitting(false);
            return;
        }

        toast.success(selectedFilter ? 'Transaction filter updated.' : 'Transaction filter created.');
        onSelectFilter(result.data.id);
        router.refresh();
        setIsSubmitting(false);
    };

    return (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <div className="flex flex-col gap-5">
                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} data-icon="alert" />
                            <AlertTitle>Unable to save filter</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="transaction-filter-name">Name</Label>
                            <Input
                                id="transaction-filter-name"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="January salary transactions"
                                required
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="transaction-filter-description">Description</Label>
                            <Input
                                id="transaction-filter-description"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                                placeholder="Optional context for this saved filter"
                            />
                        </div>
                    </div>

                    <section className="flex flex-col gap-4 rounded-xl border bg-background p-4">
                        <div className="flex flex-col gap-1">
                            <h3 className="text-sm font-medium">Customer Filter</h3>
                            <p className="text-xs text-muted-foreground">Choose the saved customer segment this transaction filter should use.</p>
                        </div>

                        <div className="relative">
                            <HugeiconsIcon
                                icon={Search01Icon}
                                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                                value={customerFilterQuery}
                                onChange={(event) => setCustomerFilterQuery(event.target.value)}
                                placeholder="Search customer filters"
                                className="rounded-xl pl-10"
                            />
                        </div>

                        <div className="max-h-72 overflow-y-auto rounded-xl border p-2">
                            <div className="flex flex-col gap-2">
                                {visibleCustomerFilters.length > 0 ? visibleCustomerFilters.map((filter) => {
                                    const isSelected = customerFilterId === filter.id;

                                    return (
                                        <Button
                                            key={filter.id}
                                            type="button"
                                            variant="ghost"
                                            className={cn(
                                                'h-auto w-full justify-start rounded-xl px-3 py-3 text-left',
                                                isSelected && 'bg-primary/10 text-primary hover:bg-primary/10',
                                            )}
                                            onClick={() => setCustomerFilterId(filter.id)}
                                        >
                                            <div className="flex w-full min-w-0 items-start gap-3">
                                                <div className="pt-0.5">
                                                    {isSelected ? (
                                                        <HugeiconsIcon icon={Tick02Icon} size={16} />
                                                    ) : (
                                                        <HugeiconsIcon icon={FilterHorizontalIcon} size={16} className="text-muted-foreground" />
                                                    )}
                                                </div>
                                                <div className="flex min-w-0 flex-1 flex-col gap-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="truncate font-medium">{filter.name}</span>
                                                        <Badge variant="outline">{filter.customerCount} customers</Badge>
                                                    </div>
                                                    <p className="line-clamp-2 text-xs text-muted-foreground">{filter.summary}</p>
                                                </div>
                                            </div>
                                        </Button>
                                    );
                                }) : (
                                    <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                                        No customer filters match the current search.
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    <section className="flex flex-col gap-4 rounded-xl border bg-background p-4">
                        <div className="flex flex-col gap-1">
                            <h3 className="text-sm font-medium">Transactions</h3>
                            <p className="text-xs text-muted-foreground">Filter linked transactions by transaction date.</p>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="transaction-date-operator">Date rule</Label>
                                <Select
                                    value={dateState.operator}
                                    onValueChange={(value) => setDateState((current) => ({
                                        ...current,
                                        operator: value as TransactionFilterDateOperator,
                                    }))}
                                >
                                    <SelectTrigger id="transaction-date-operator" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="between">Between</SelectItem>
                                            <SelectItem value="onOrAfter">On or after</SelectItem>
                                            <SelectItem value="onOrBefore">On or before</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>

                            {dateState.operator !== 'onOrBefore' ? (
                                <div className="grid gap-2">
                                    <Label htmlFor="transaction-date-from">From date</Label>
                                    <Input
                                        id="transaction-date-from"
                                        type="date"
                                        value={dateState.fromDate}
                                        onChange={(event) => setDateState((current) => ({ ...current, fromDate: event.target.value }))}
                                        required
                                    />
                                </div>
                            ) : null}

                            {dateState.operator !== 'onOrAfter' ? (
                                <div className="grid gap-2">
                                    <Label htmlFor="transaction-date-to">To date</Label>
                                    <Input
                                        id="transaction-date-to"
                                        type="date"
                                        value={dateState.toDate}
                                        onChange={(event) => setDateState((current) => ({ ...current, toDate: event.target.value }))}
                                        required
                                    />
                                </div>
                            ) : null}
                        </div>

                        {selectedCustomerFilter ? (
                            <div className="rounded-xl bg-muted/50 p-3 text-sm">
                                <p className="font-medium">Selected Customer Segment</p>
                                <p className="mt-1 text-muted-foreground">{selectedCustomerFilter.summary}</p>
                            </div>
                        ) : null}
                    </section>
                </div>
            </div>

            <div className="flex shrink-0 items-center justify-between border-t px-6 py-4">
                <p className="text-xs text-muted-foreground">
                    {selectedFilter
                        ? selectedFilter.updatedByName
                            ? `Last updated ${dateFormatter.format(new Date(selectedFilter.updatedAt))} by ${selectedFilter.updatedByName}`
                            : `Last updated ${dateFormatter.format(new Date(selectedFilter.updatedAt))}`
                        : 'New filters combine one customer filter with one transaction date rule.'}
                </p>

                <Button type="submit" className="rounded-xl" disabled={isSubmitting}>
                    <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                    {isSubmitting ? 'Saving...' : selectedFilter ? 'Save Changes' : 'Create Filter'}
                </Button>
            </div>
        </form>
    );
}

export function TransactionFiltersPanel({ filters, customerFilters, selectedFilterId }: TransactionFiltersPanelProps) {
    const {
        filterQuery,
        setFilterQuery,
        visibleFilters,
        selectedFilter,
        updateSelectedFilter,
    } = useTransactionFilters({ filters, selectedFilterId, paramName: 'filterId' });

    return (
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border bg-card">
            <aside className="flex h-full w-80 shrink-0 flex-col border-r bg-background/60">
                <div className="flex shrink-0 flex-col gap-4 border-b p-5">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-base font-semibold">Transaction Filters</h2>
                        <p className="text-xs text-muted-foreground">
                            Select a saved filter to edit it, or combine a customer segment with a date rule.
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
                    <div className="flex flex-col gap-2">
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
                                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="truncate font-medium">{filter.name}</span>
                                                <Badge variant="secondary">v{filter.definition.version}</Badge>
                                            </div>
                                            {filter.description ? (
                                                <p className="line-clamp-2 text-xs text-muted-foreground">{filter.description}</p>
                                            ) : null}
                                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                <span>{filter.transactionCount} transactions</span>
                                                <span>{filter.customerCount} customers</span>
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
                    <div className="flex flex-col gap-1">
                        <h2 className="text-base font-semibold">
                            {selectedFilter ? 'Edit Transaction Filter' : 'Create Transaction Filter'}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {selectedFilter
                                ? 'Adjust the customer segment and date rule used by this saved transaction filter.'
                                : 'Create a reusable transaction filter from a customer segment and transaction date rule.'}
                        </p>
                    </div>

                    {selectedFilter ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">{selectedFilter.transactionCount} transactions</Badge>
                            <Badge variant="outline">{selectedFilter.customerFilterName}</Badge>
                        </div>
                    ) : null}
                </div>

                <TransactionFilterEditor
                    key={selectedFilter?.id ?? 'new-filter'}
                    selectedFilter={selectedFilter}
                    customerFilters={customerFilters}
                    onSelectFilter={updateSelectedFilter}
                />
            </div>
        </div>
    );
}