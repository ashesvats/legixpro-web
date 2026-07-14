import { listCustomerFilters, listCustomerLabels, listCustomers } from '@/app/actions/customer_actions';
import { CustomersScopedSidebar } from '@/components/customers/CustomersScopedSidebar';
import { CustomersTable } from '@/components/customers/CustomersTable';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';

type CustomersPageProps = {
    searchParams: Promise<{
        q?: string;
        page?: string;
        pageSize?: string;
        labels?: string;
        filterIds?: string;
    }>;
};

function parsePositiveNumber(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 1) {
        return fallback;
    }

    return Math.floor(parsed);
}

export default async function CustomersPage({ searchParams }: CustomersPageProps) {
    await requireAccessPolicy(ACCESS_POLICIES.pages.customers);
    const query = await searchParams;

    const labelIds = typeof query.labels === 'string'
        ? query.labels.split(',').map((value) => value.trim()).filter(Boolean)
        : [];
    const filterIds = typeof query.filterIds === 'string'
        ? query.filterIds.split(',').map((value) => value.trim()).filter(Boolean)
        : [];

    const [customers, labels, filters] = await Promise.all([
        listCustomers({
            search: query.q,
            page: parsePositiveNumber(query.page, 1),
            pageSize: parsePositiveNumber(query.pageSize, 10),
            labelIds,
            filterIds,
        }),
        listCustomerLabels(),
        listCustomerFilters(),
    ]);

    return (
        <div className="flex min-h-0 flex-1 flex-col bg-background">
            <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background">
                <div className="flex flex-1 items-center gap-2 px-3">
                    <SidebarTrigger />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbPage className="line-clamp-1">Customers</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <div className="flex min-h-0 flex-1 overflow-hidden">
                <aside className="flex h-full w-80 shrink-0 overflow-hidden border-r">
                    <CustomersScopedSidebar
                        filters={filters}
                        labels={labels}
                        selectedFilterIds={customers.filterIds}
                        selectedLabelIds={customers.labelIds}
                        search={customers.search}
                    />
                </aside>
                <div className="flex min-w-0 flex-1 overflow-hidden p-6">
                    <CustomersTable customers={customers} labels={labels} />
                </div>
            </div>
        </div>
    );
}