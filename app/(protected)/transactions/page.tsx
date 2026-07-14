import { listTransactionFilters, listTransactions } from '@/app/actions/transactions_actions';
import { TransactionsScopedSidebar } from '@/components/transactions/TransactionsScopedSidebar';
import { TransactionsTable } from '@/components/transactions/TransactionsTable';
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

type TransactionsPageProps = {
    searchParams: Promise<{
        q?: string;
        page?: string;
        pageSize?: string;
        transactionFilterId?: string;
    }>;
};

function parsePositiveNumber(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 1) {
        return fallback;
    }

    return Math.floor(parsed);
}

export default async function TransactionsPage({ searchParams }: TransactionsPageProps) {
    await requireAccessPolicy(ACCESS_POLICIES.pages.transactions);
    const query = await searchParams;

    const [transactions, transactionFilters] = await Promise.all([
        listTransactions({
            search: query.q,
            page: parsePositiveNumber(query.page, 1),
            pageSize: parsePositiveNumber(query.pageSize, 10),
            transactionFilterId: query.transactionFilterId,
        }),
        listTransactionFilters(),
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
                                <BreadcrumbPage className="line-clamp-1">Transactions</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <div className="flex min-h-0 flex-1 overflow-hidden">
                <aside className="flex h-full w-80 shrink-0 overflow-hidden border-r">
                    <TransactionsScopedSidebar
                        search={transactions.search}
                        summary={transactions.summary}
                        filters={transactionFilters}
                        selectedFilterId={transactions.transactionFilterId}
                    />
                </aside>
                <div className="flex min-w-0 flex-1 overflow-hidden p-6">
                    <TransactionsTable transactions={transactions} />
                </div>
            </div>
        </div>
    );
}