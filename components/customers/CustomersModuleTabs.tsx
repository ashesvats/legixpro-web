'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type {
    CustomerFilterListItem,
    CustomerLabelOption,
    CustomerListResult,
} from '@/app/actions/customer_actions';
import { CustomerFiltersPanel } from '@/components/customers/CustomerFiltersPanel';
import { CustomersScopedSidebar } from '@/components/customers/CustomersScopedSidebar';
import { CustomersTable } from '@/components/customers/CustomersTable';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type CustomersModuleTab = 'customers' | 'filters';

type CustomersModuleTabsProps = {
    activeTab: CustomersModuleTab;
    customers: CustomerListResult;
    labels: CustomerLabelOption[];
    filters: CustomerFilterListItem[];
};

export function CustomersModuleTabs({ activeTab, customers, labels, filters }: CustomersModuleTabsProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();

    const handleTabChange = (nextTab: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', nextTab);

        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname);
    };

    return (
        <Tabs value={activeTab} onValueChange={handleTabChange} className="gap-4">
            <div className="rounded-2xl border bg-card p-1.5 shadow-xs">
                <TabsList className="h-auto w-full rounded-xl bg-transparent p-0">
                    <TabsTrigger value="customers" className="min-h-14 flex-1 rounded-xl px-4 py-3 data-active:bg-primary/8 data-active:text-primary data-active:shadow-none">
                        <div className="flex flex-col items-start text-left">
                            <span className="font-medium">Customers</span>
                            <span className="text-xs text-muted-foreground">Browse customer records with saved filters and labels</span>
                        </div>
                    </TabsTrigger>
                    <TabsTrigger value="filters" className="min-h-14 flex-1 rounded-xl px-4 py-3 data-active:bg-primary/8 data-active:text-primary data-active:shadow-none">
                        <div className="flex flex-col items-start text-left">
                            <span className="font-medium">Filters</span>
                            <span className="text-xs text-muted-foreground">Manage reusable banking segments backed by JSON rules</span>
                        </div>
                    </TabsTrigger>
                </TabsList>
            </div>

            <TabsContent value="customers" className="mt-0">
                <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
                    <CustomersScopedSidebar
                        filters={filters}
                        labels={labels}
                        selectedFilterIds={customers.filterIds}
                        selectedLabelIds={customers.labelIds}
                        search={customers.search}
                    />
                    <CustomersTable customers={customers} labels={labels} />
                </div>
            </TabsContent>

            <TabsContent value="filters" className="mt-0">
                <CustomerFiltersPanel filters={filters} />
            </TabsContent>
        </Tabs>
    );
}