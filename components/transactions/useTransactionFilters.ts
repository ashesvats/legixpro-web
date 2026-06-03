'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { TransactionFilterListItem } from '@/app/actions/transactions_actions';

type UseTransactionFiltersInput = {
    filters: TransactionFilterListItem[];
    selectedFilterId?: string | null;
    paramName?: string;
};

export function useTransactionFilters({ filters, selectedFilterId, paramName = 'transactionFilterId' }: UseTransactionFiltersInput) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [filterQuery, setFilterQuery] = useState('');

    const selectedFilter = filters.find((filter) => filter.id === selectedFilterId) ?? null;

    const visibleFilters = useMemo(() => {
        const query = filterQuery.trim().toLowerCase();
        if (!query) {
            return filters;
        }

        return filters.filter((filter) => {
            return filter.name.toLowerCase().includes(query)
                || filter.description?.toLowerCase().includes(query)
                || filter.customerFilterName.toLowerCase().includes(query)
                || filter.summary.toLowerCase().includes(query)
                || filter.customerFilterSummary.toLowerCase().includes(query);
        });
    }, [filters, filterQuery]);

    const updateSelectedFilter = (filterId: string | null) => {
        const params = new URLSearchParams(searchParams.toString());

        if (filterId) {
            params.set(paramName, filterId);
        } else {
            params.delete(paramName);
        }

        params.set('page', '1');

        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname);
    };

    return {
        filterQuery,
        setFilterQuery,
        visibleFilters,
        selectedFilter,
        updateSelectedFilter,
    };
}