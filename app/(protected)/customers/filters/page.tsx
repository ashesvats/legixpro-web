import { listCustomerFilters } from '@/app/actions/customer_actions';
import { CustomerFiltersPanel } from '@/components/customers/CustomerFiltersPanel';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';

type CustomerFiltersPageProps = {
    searchParams: Promise<{
        filterId?: string;
    }>;
};

export default async function CustomerFiltersPage({ searchParams }: CustomerFiltersPageProps) {
    await requireAccessPolicy(ACCESS_POLICIES.pages.customers);
    const query = await searchParams;
    const filters = await listCustomerFilters();

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <SiteHeader breadcrumbs={[
                { label: 'Customers', href: '/customers' },
                { label: 'Filters', href: '/customers/filters' },
            ]} />

            <div className="flex min-h-0 flex-1 overflow-hidden p-6">
                <CustomerFiltersPanel filters={filters} selectedFilterId={query.filterId} />
            </div>
        </div>
    );
}
