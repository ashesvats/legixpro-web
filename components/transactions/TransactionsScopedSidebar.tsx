'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { TransactionFilterListItem, TransactionListSummary } from '@/app/actions/transactions_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTransactionFilters } from '@/components/transactions/useTransactionFilters';
import { cn } from '@/lib/utils';
import { FilterHorizontalIcon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type TransactionsScopedSidebarProps = {
    search: string;
    summary: TransactionListSummary;
    filters: TransactionFilterListItem[];
    selectedFilterId: string | null;
};

export function TransactionsScopedSidebar({ search, summary, filters, selectedFilterId }: TransactionsScopedSidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const {
        filterQuery,
        setFilterQuery,
        visibleFilters,
        updateSelectedFilter,
    } = useTransactionFilters({ filters, selectedFilterId });

    const updateQuery = (updates: Record<string, string | null>) => {
        const params = new URLSearchParams(searchParams.toString());

        Object.entries(updates).forEach(([key, value]) => {
            if (!value) {
                params.delete(key);
                return;
            }

            params.set(key, value);
        });

        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname);
    };

    const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const nextSearch = String(formData.get('q') ?? '').trim();

        updateQuery({
            q: nextSearch || null,
            page: '1',
        });
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-5">
            <form onSubmit={handleSearchSubmit} className="space-y-2">
                <label htmlFor="transactions-search" className="text-xs font-medium text-muted-foreground">Search transactions</label>
                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        id="transactions-search"
                        name="q"
                        defaultValue={search}
                        placeholder="Customer UID, description, reference..."
                        className="rounded-xl pl-10"
                    />
                </div>
            </form>

            <div className="flex flex-col gap-3 rounded-2xl border bg-muted/20 p-4">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                        <h3 className="text-sm font-medium">Saved filters</h3>
                        <p className="text-xs text-muted-foreground">Customer segment plus transaction date.</p>
                    </div>
                    <Badge variant="secondary">{selectedFilterId ? '1' : '0'} selected</Badge>
                </div>

                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        value={filterQuery}
                        onChange={(event) => setFilterQuery(event.target.value)}
                        placeholder="Search saved filters"
                        className="h-9 rounded-xl pl-10"
                    />
                </div>

                <div className="max-h-56 overflow-auto pr-1">
                    <div className="flex flex-col gap-1">
                        {visibleFilters.map((filter) => {
                            const isSelected = selectedFilterId === filter.id;

                            return (
                                <Button
                                    key={filter.id}
                                    type="button"
                                    variant="ghost"
                                    className={cn(
                                        'h-auto w-full justify-start rounded-lg px-2 py-2 text-left',
                                        isSelected && 'bg-primary/10 text-primary hover:bg-primary/10',
                                    )}
                                    onClick={() => updateSelectedFilter(isSelected ? null : filter.id)}
                                >
                                    <div className="flex w-full min-w-0 items-start gap-2">
                                        {isSelected ? <HugeiconsIcon icon={Tick02Icon} size={14} /> : <HugeiconsIcon icon={FilterHorizontalIcon} size={14} className="text-muted-foreground" />}
                                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                                            <div className="flex min-w-0 items-center justify-between gap-2">
                                                <span className="truncate text-sm font-medium">{filter.name}</span>
                                                <Badge variant="outline">{filter.transactionCount}</Badge>
                                            </div>
                                            <span className="line-clamp-2 text-xs text-muted-foreground">{filter.summary}</span>
                                        </div>
                                    </div>
                                </Button>
                            );
                        })}
                        {visibleFilters.length === 0 ? <p className="px-2 py-1 text-xs text-muted-foreground">No filters found.</p> : null}
                    </div>
                </div>

                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 rounded-xl"
                        onClick={() => updateSelectedFilter(null)}
                        disabled={!selectedFilterId}
                    >
                        Clear
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 rounded-xl"
                        onClick={() => router.push('/transactions/filters')}
                    >
                        Manage Filters
                    </Button>
                </div>
            </div>

            <div className="space-y-3 rounded-2xl border bg-muted/20 p-4">
                <div>
                    <h3 className="text-sm font-medium">Transaction summary</h3>
                    <p className="text-xs text-muted-foreground">Calculated from the current search result set.</p>
                </div>

                <div className="grid gap-3">
                    <div className="rounded-xl border bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground">Transactions</p>
                        <p className="mt-1 text-lg font-semibold">{summary.totalTransactions}</p>
                    </div>
                    <div className="rounded-xl border bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground">Linked customers</p>
                        <p className="mt-1 text-lg font-semibold">{summary.customerCount}</p>
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border bg-muted/20 p-4">
                <h3 className="text-sm font-medium">Data model</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                    Each row currently keeps only date, customer UID, description, and reference while staying linked to the customer master.
                </p>
            </div>

            <Button
                type="button"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => updateQuery({ q: null, page: '1' })}
                disabled={!search}
            >
                Reset transaction search
            </Button>
        </div>
    );
}