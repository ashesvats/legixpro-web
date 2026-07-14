'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { CustomerFilterListItem, CustomerLabelOption } from '@/app/actions/customer_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FilterHorizontalIcon, MoreVerticalIcon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type CustomersScopedSidebarProps = {
    filters: CustomerFilterListItem[];
    labels: CustomerLabelOption[];
    selectedFilterIds: string[];
    selectedLabelIds: string[];
    search: string;
};

export function CustomersScopedSidebar({
    filters,
    labels,
    selectedFilterIds,
    selectedLabelIds,
    search,
}: CustomersScopedSidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [filterQuery, setFilterQuery] = useState('');
    const [labelQuery, setLabelQuery] = useState('');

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

    const handleToggleFilter = (filterId: string) => {
        const next = new Set(selectedFilterIds);
        if (next.has(filterId)) {
            next.delete(filterId);
        } else {
            next.add(filterId);
        }

        updateQuery({
            filterIds: next.size > 0 ? [...next].join(',') : null,
            page: '1',
        });
    };

    const handleToggleLabel = (labelId: string) => {
        const next = new Set(selectedLabelIds);
        if (next.has(labelId)) {
            next.delete(labelId);
        } else {
            next.add(labelId);
        }

        updateQuery({
            labels: next.size > 0 ? [...next].join(',') : null,
            page: '1',
        });
    };

    const handleReset = () => {
        updateQuery({
            q: null,
            filterIds: null,
            labels: null,
            page: '1',
        });
    };

    const visibleFilters = useMemo(() => {
        const query = filterQuery.trim().toLowerCase();
        if (!query) {
            return filters;
        }

        return filters.filter((filter) => filter.name.toLowerCase().includes(query));
    }, [filters, filterQuery]);

    const visibleLabels = useMemo(() => {
        const query = labelQuery.trim().toLowerCase();
        if (!query) {
            return labels;
        }

        return labels.filter((label) => label.name.toLowerCase().includes(query));
    }, [labels, labelQuery]);

    return (
        <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-5">
            {/* <div className="space-y-1">
                <h2 className="text-base font-semibold">Customer Controls</h2>
                <p className="text-xs text-muted-foreground">Search customers, then narrow the table using multi-select filters and labels.</p>
            </div> */}
            <form onSubmit={handleSearchSubmit} className="space-y-2">
                <label htmlFor="customers-search" className="text-xs font-medium text-muted-foreground">Search customers</label>
                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        id="customers-search"
                        name="q"
                        defaultValue={search}
                        placeholder="Name, email, phone..."
                        className="rounded-xl pl-10"
                    />
                </div>
            </form>

            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-medium">Filters</h3>
                        <Badge variant="secondary">{selectedFilterIds.length} selected</Badge>
                    </div>
                    <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg px-2" asChild>
                            <a href="/customers/filters">Manage</a>
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Filter controls">
                                    <HugeiconsIcon icon={MoreVerticalIcon} size={16} />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => updateQuery({ filterIds: null, page: '1' })}>Clear filters</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        value={filterQuery}
                        onChange={(event) => setFilterQuery(event.target.value)}
                        placeholder="Search filters"
                        className="h-9 rounded-xl pl-10"
                    />
                </div>
                <div className="max-h-56 space-y-1 overflow-auto pr-1">
                    {visibleFilters.map((filter) => (
                        <Button
                            key={filter.id}
                            type="button"
                            variant="ghost"
                            className={cn(
                                'h-9 w-full justify-between rounded-lg',
                                selectedFilterIds.includes(filter.id) && 'bg-primary/10 text-primary hover:bg-primary/10',
                            )}
                            onClick={() => handleToggleFilter(filter.id)}
                        >
                            <span className="flex min-w-0 items-center gap-2 truncate text-left">
                                {selectedFilterIds.includes(filter.id) ? <HugeiconsIcon icon={Tick02Icon} size={14} /> : <HugeiconsIcon icon={FilterHorizontalIcon} size={14} className="text-muted-foreground" />}
                                <span className="truncate">{filter.name}</span>
                            </span>
                            <Badge variant="outline">{filter.customerCount}</Badge>
                        </Button>
                    ))}
                    {visibleFilters.length === 0 ? <p className="px-2 py-1 text-xs text-muted-foreground">No filters found.</p> : null}
                </div>
            </div>

            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-medium">Labels</h3>
                        <Badge variant="secondary">{selectedLabelIds.length} selected</Badge>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Label controls">
                                <HugeiconsIcon icon={MoreVerticalIcon} size={16} />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => updateQuery({ labels: null, page: '1' })}>Clear labels</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                <div className="relative">
                    <HugeiconsIcon
                        icon={Search01Icon}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        value={labelQuery}
                        onChange={(event) => setLabelQuery(event.target.value)}
                        placeholder="Search labels"
                        className="h-9 rounded-xl pl-10"
                    />
                </div>
                <div className="max-h-64 space-y-1 overflow-auto pr-1">
                    {visibleLabels.length > 0 ? visibleLabels.map((label) => {
                        const isSelected = selectedLabelIds.includes(label.id);

                        return (
                            <Button
                                key={label.id}
                                type="button"
                                variant="ghost"
                                className={cn(
                                    'h-9 w-full justify-between rounded-lg',
                                    isSelected && 'bg-primary/10 text-primary hover:bg-primary/10',
                                )}
                                onClick={() => handleToggleLabel(label.id)}
                            >
                                <span className="flex min-w-0 items-center gap-2 truncate text-left">
                                    {isSelected ? <HugeiconsIcon icon={Tick02Icon} size={14} /> : null}
                                    <span className="truncate">{label.name}</span>
                                </span>
                                <Badge variant="outline">{label.customerCount}</Badge>
                            </Button>
                        );
                    }) : (
                        <p className="px-2 py-1 text-xs text-muted-foreground">No labels found.</p>
                    )}
                </div>
            </div>

            <Button
                type="button"
                variant="outline"
                className="w-full rounded-xl"
                onClick={handleReset}
                disabled={!search && selectedFilterIds.length === 0 && selectedLabelIds.length === 0}
            >
                Reset customer controls
            </Button>
        </div>
    );
}
