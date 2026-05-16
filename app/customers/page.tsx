import Link from 'next/link';
import { listCustomerFilters, listCustomerLabels, listCustomers } from '@/app/actions/customer_actions';
import { CustomersModuleTabs, type CustomersModuleTab } from '@/components/customers/CustomersModuleTabs';
import { AppHeader } from '@/components/shared/AppHeader';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tick02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type CustomersPageProps = {
    searchParams: Promise<{
        q?: string;
        page?: string;
        pageSize?: string;
        labels?: string;
        filterId?: string;
        tab?: string;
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
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.customers);
    const query = await searchParams;
    const activeTab: CustomersModuleTab = query.tab === 'filters' ? 'filters' : 'customers';

    const labelIds = typeof query.labels === 'string'
        ? query.labels.split(',').map((value) => value.trim()).filter(Boolean)
        : [];

    const [customers, labels, filters] = await Promise.all([
        listCustomers({
            search: query.q,
            page: parsePositiveNumber(query.page, 1),
            pageSize: parsePositiveNumber(query.pageSize, 10),
            labelIds,
            filterId: query.filterId,
        }),
        listCustomerLabels(),
        listCustomerFilters(),
    ]);

    const deliveryOptedCount = customers.items.filter((customer) => customer.deliveryOpted).length;

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="min-h-0 flex-1 border-b bg-background/95 px-4 py-1 backdrop-blur supports-backdrop-filter:bg-background/80">
                <div className="mx-auto w-full">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/dashboard">Dashboard</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Customers</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <div className="flex flex-col gap-2">
                    <h1 className="font-heading text-3xl font-medium text-foreground">Customers</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Manage customer records, labels, reusable segments, and CSV imports from one workspace.
                    </p>
                </div>

                <div className="grid gap-3 md:grid-cols-4">
                    <SummaryCard label="Matching customers" value={String(customers.totalCount)} icon={UserGroupIcon} />
                    <SummaryCard label="Saved filters" value={String(filters.length)} icon={Tick02Icon} />
                    <SummaryCard label="Labels available" value={String(labels.length)} icon={Tick02Icon} />
                    <SummaryCard label="Delivery opted on page" value={String(deliveryOptedCount)} icon={Tick02Icon} />
                </div>

                <CustomersModuleTabs activeTab={activeTab} customers={customers} labels={labels} filters={filters} />
            </div>
        </div>
    );
}

type SummaryCardProps = {
    label: string;
    value: string;
    icon: typeof UserGroupIcon;
};

function SummaryCard({ label, value, icon }: SummaryCardProps) {
    return (
        <Card className="shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs uppercase tracking-wide">{label}</CardDescription>
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <HugeiconsIcon icon={icon} size={16} />
                </div>
            </CardHeader>
            <CardContent className="pt-0">
                <CardTitle className="text-2xl">{value}</CardTitle>
            </CardContent>
        </Card>
    );
}