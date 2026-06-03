'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { TransactionListResult } from '@/app/actions/transactions_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
});

type TransactionsTableProps = {
    transactions: TransactionListResult;
};

export function TransactionsTable({ transactions }: TransactionsTableProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();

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

    const handlePageSizeChange = (value: string) => {
        updateQuery({ pageSize: value, page: '1' });
    };

    const handlePageChange = (page: number) => {
        updateQuery({ page: String(page) });
    };

    const showingFrom = transactions.totalCount === 0 ? 0 : (transactions.page - 1) * transactions.pageSize + 1;
    const showingTo = Math.min(transactions.totalCount, transactions.page * transactions.pageSize);

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
            <div className="flex shrink-0 flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <h2 className="text-base font-semibold">Transaction Master</h2>
                    <p className="text-sm text-muted-foreground">
                        Banking transaction rows with the current minimal field set.
                    </p>
                </div>

                {transactions.search ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-full">Search: {transactions.search}</Badge>
                    </div>
                ) : null}

                {transactions.selectedFilter ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-full">Filter: {transactions.selectedFilter.name}</Badge>
                        <Badge variant="outline" className="rounded-full">{transactions.selectedFilter.summary}</Badge>
                        <Badge variant="outline" className="rounded-full">Customer: {transactions.selectedFilter.customerFilterName}</Badge>
                    </div>
                ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border/80">
                <Table className="min-w-220">
                    <TableHeader>
                        <TableRow>
                            <TableHead>Txn Date</TableHead>
                            <TableHead>Customer UID</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Reference</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {transactions.items.length > 0 ? transactions.items.map((transaction) => (
                            <TableRow key={transaction.id}>
                                <TableCell className="whitespace-nowrap font-medium">{dateFormatter.format(new Date(transaction.transactionDate))}</TableCell>
                                <TableCell>{transaction.customerUid}</TableCell>
                                <TableCell>
                                    <div className="flex max-w-2xl flex-col gap-1">
                                        <span className="font-medium">{transaction.description}</span>
                                    </div>
                                </TableCell>
                                <TableCell>{transaction.referenceNumber || '—'}</TableCell>
                            </TableRow>
                        )) : (
                            <TableRow>
                                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                                    No transactions match the current search.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex shrink-0 flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-muted-foreground">
                    Showing {showingFrom} to {showingTo} of {transactions.totalCount} transactions
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Rows</span>
                        <Select value={String(transactions.pageSize)} onValueChange={handlePageSizeChange}>
                            <SelectTrigger className="w-20">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {PAGE_SIZE_OPTIONS.map((value) => (
                                        <SelectItem key={value} value={value}>{value}</SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={transactions.page <= 1}
                            onClick={() => handlePageChange(transactions.page - 1)}
                        >
                            Previous
                        </Button>
                        <span className="min-w-24 text-center text-sm text-muted-foreground">
                            Page {transactions.page} of {transactions.totalPages}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={transactions.page >= transactions.totalPages}
                            onClick={() => handlePageChange(transactions.page + 1)}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}