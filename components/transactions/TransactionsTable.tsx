'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
    importTransactionsCsv,
    type TransactionImportStats,
    type TransactionListResult,
} from '@/app/actions/transactions_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert02Icon, Csv01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
});

type TransactionsTableProps = {
    transactions: TransactionListResult;
};

type TransactionImportDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

function parseCsvRow(line: string): string[] {
    const cells: string[] = [];
    let current = '';
    let insideQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
        const char = line[index];

        if (char === '"') {
            const nextChar = line[index + 1];
            if (insideQuotes && nextChar === '"') {
                current += '"';
                index += 1;
                continue;
            }

            insideQuotes = !insideQuotes;
            continue;
        }

        if (char === ',' && !insideQuotes) {
            cells.push(current);
            current = '';
            continue;
        }

        current += char;
    }

    cells.push(current);
    return cells;
}

function parseCsv(text: string): Record<string, string>[] {
    const normalizedText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!normalizedText) {
        return [];
    }

    const rows: string[] = [];
    let current = '';
    let insideQuotes = false;

    for (let index = 0; index < normalizedText.length; index += 1) {
        const char = normalizedText[index];

        if (char === '"') {
            const nextChar = normalizedText[index + 1];
            if (insideQuotes && nextChar === '"') {
                current += '"';
                index += 1;
                continue;
            }

            insideQuotes = !insideQuotes;
            current += char;
            continue;
        }

        if (char === '\n' && !insideQuotes) {
            rows.push(current);
            current = '';
            continue;
        }

        current += char;
    }

    if (current) {
        rows.push(current);
    }

    if (rows.length === 0) {
        return [];
    }

    const headers = parseCsvRow(rows[0]).map((header) => header.trim());
    if (headers.length === 0) {
        return [];
    }

    return rows.slice(1).map((row) => {
        const values = parseCsvRow(row);
        return headers.reduce<Record<string, string>>((record, header, index) => {
            record[header] = values[index] ?? '';
            return record;
        }, {});
    });
}

function TransactionImportDialog({ open, onOpenChange }: TransactionImportDialogProps) {
    const router = useRouter();
    const [file, setFile] = useState<File | null>(null);
    const [stats, setStats] = useState<TransactionImportStats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const reset = () => {
        setFile(null);
        setStats(null);
        setError(null);
        setIsSubmitting(false);
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            reset();
        }

        onOpenChange(nextOpen);
    };

    const handleImport = async () => {
        if (!file) {
            setError('Choose a CSV file first.');
            return;
        }

        setError(null);
        setStats(null);
        setIsSubmitting(true);

        try {
            const rows = parseCsv(await file.text());
            if (rows.length === 0) {
                setIsSubmitting(false);
                setError('The selected file has no rows.');
                return;
            }

            const result = await importTransactionsCsv({ rows });
            setIsSubmitting(false);

            if (!result.success) {
                setError(result.error);
                return;
            }

            setStats(result.data);
            setFile(null);
            toast.success(`Imported ${result.data.insertedCount} transaction rows`);
            router.refresh();
        } catch {
            setIsSubmitting(false);
            setError('Failed to import transactions from CSV.');
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Import transactions from CSV</DialogTitle>
                    <DialogDescription>
                        Upload a CSV file with customer UID, transaction date, description, and reference columns.
                    </DialogDescription>
                </DialogHeader>

                {error ? (
                    <Alert variant="destructive">
                        <HugeiconsIcon icon={Alert02Icon} />
                        <AlertTitle>Import failed</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                ) : null}

                {stats ? (
                    <Alert>
                        <HugeiconsIcon icon={Tick02Icon} />
                        <AlertTitle>Import complete</AlertTitle>
                        <AlertDescription>
                            Imported {stats.insertedCount} rows from {stats.totalRows}. {stats.invalidCount} rows were skipped.
                        </AlertDescription>
                    </Alert>
                ) : null}

                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="transaction-import-file">CSV file</Label>
                        <Input
                            id="transaction-import-file"
                            type="file"
                            accept=".csv,text/csv"
                            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                        />
                        <p className="text-sm text-muted-foreground">
                            Supported column names include customer_id, transaction_date, description, and reference.
                        </p>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                        Close
                    </Button>
                    <Button type="button" onClick={handleImport} disabled={!file || isSubmitting}>
                        {isSubmitting ? 'Importing…' : 'Import CSV'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isImportOpen, setIsImportOpen] = useState(false);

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
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-base font-semibold">Transaction Master</h2>
                        <p className="text-sm text-muted-foreground">
                            Banking transaction rows with the current minimal field set.
                        </p>
                    </div>

                    <Button type="button" size="sm" onClick={() => setIsImportOpen(true)}>
                        <HugeiconsIcon icon={Csv01Icon} className="mr-2 size-4" />
                        Import CSV
                    </Button>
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

            <TransactionImportDialog open={isImportOpen} onOpenChange={setIsImportOpen} />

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