import { listTransactionFilters, listTransactions } from '@/app/actions/transactions_actions';
import { TransactionsScopedSidebar } from '@/components/transactions/TransactionsScopedSidebar';
import { TransactionsTable } from '@/components/transactions/TransactionsTable';
import { SiteHeader } from '@/components/shared/SiteHeader';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { FilterHorizontalIcon } from '@hugeicons/core-free-icons';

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
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <SiteHeader breadcrumbs={[
                { label: 'Transactions', href: '/transactions' },
            ]} actions={
                <Button variant="outline" size="sm" asChild>
                    <a href="/transactions/filters">
                        <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={2} className="mr-1.5 size-4" />
                        Manage Filters
                    </a>
                </Button>
            } />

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