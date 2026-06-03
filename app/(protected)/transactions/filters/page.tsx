import { listCustomerFilters } from '@/app/actions/customer_actions';
import { listTransactionFilters } from '@/app/actions/transactions_actions';
import { TransactionFiltersPanel } from '@/components/transactions/TransactionFiltersPanel';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

type TransactionFiltersPageProps = {
    searchParams: Promise<{
        filterId?: string;
    }>;
};

export default async function TransactionFiltersPage({ searchParams }: TransactionFiltersPageProps) {
    await requireAccessPolicy(ACCESS_POLICIES.pages.transactions);
    const query = await searchParams;
    const [filters, customerFilters] = await Promise.all([
        listTransactionFilters(),
        listCustomerFilters(),
    ]);

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <SiteHeader breadcrumbs={[
                { label: 'Transactions', href: '/transactions' },
                { label: 'Filters', href: '/transactions/filters' },
            ]} />

            <div className="flex min-h-0 flex-1 overflow-hidden p-6">
                <TransactionFiltersPanel
                    filters={filters}
                    customerFilters={customerFilters}
                    selectedFilterId={query.filterId}
                />
            </div>
        </div>
    );
}