import Link from 'next/link';
import { Add01Icon, Tick02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { listCustomerFilters, listCustomerLabels, listCustomers } from '@/app/actions/customer_actions';
import { CustomersModuleTabs, type CustomersModuleTab } from '@/components/customers/CustomersModuleTabs';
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
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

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
    await requireAccessPolicy(ACCESS_POLICIES.pages.customers);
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
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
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

            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex flex-col gap-2">
                    <h1 className="font-heading text-3xl font-semibold text-foreground">Customers</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Manage customer records, labels, reusable segments, and CSV imports from one workspace.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Button className="rounded-xl">
                        <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                        Add customer
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <SummaryCard label="Matching customers" value={String(customers.totalCount)} icon={UserGroupIcon} iconTone="bg-primary/10 text-primary" />
                <SummaryCard label="Saved filters" value={String(filters.length)} icon={Tick02Icon} iconTone="bg-indigo-500/10 text-indigo-600" />
                <SummaryCard label="Labels available" value={String(labels.length)} icon={Tick02Icon} iconTone="bg-emerald-500/10 text-emerald-600" />
                <SummaryCard label="Delivery opted on page" value={String(deliveryOptedCount)} icon={Tick02Icon} iconTone="bg-amber-500/10 text-amber-600" />
            </div>

            <CustomersModuleTabs activeTab={activeTab} customers={customers} labels={labels} filters={filters} />
        </div>
    );
}

type SummaryCardProps = {
    label: string;
    value: string;
    icon: typeof UserGroupIcon;
    iconTone: string;
};

function SummaryCard({ label, value, icon, iconTone }: SummaryCardProps) {
    return (
        <Card className="rounded-2xl border-border/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-sm text-muted-foreground">{label}</CardDescription>
                <div className={`flex size-9 items-center justify-center rounded-xl ${iconTone}`}>
                    <HugeiconsIcon icon={icon} size={16} />
                </div>
            </CardHeader>
            <CardContent className="pt-0">
                <CardTitle className="text-3xl font-semibold tracking-tight">{value}</CardTitle>
            </CardContent>
        </Card>
    );
}