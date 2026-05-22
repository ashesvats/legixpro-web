'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
    createLabel,
    importCustomersCsv,
    updateCustomerLabels,
    type CustomerFilterListItem,
    type CustomerImportStats,
    type CustomerLabelOption,
    type CustomerListItem,
    type CustomerListResult,
} from '@/app/actions/customer_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    Add01Icon,
    Alert02Icon,
    Csv01Icon,
    FilterHorizontalIcon,
    MoreVerticalIcon,
    Search01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

type CustomersTableProps = {
    customers: CustomerListResult;
    labels: CustomerLabelOption[];
    filters: CustomerFilterListItem[];
};

type CreateLabelDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

type ManageCustomerLabelsDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customer: CustomerListItem | null;
    labels: CustomerLabelOption[];
};

type CustomerImportDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

function buildCustomerDisplayName(customer: CustomerListItem): string {
    return customer.fullName || [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.uid;
}

function formatOptInSummary(customer: CustomerListItem): string[] {
    const enabled: string[] = [];

    if (customer.mobileOpted) {
        enabled.push('Mobile');
    }

    if (customer.whatsappOpted) {
        enabled.push('WhatsApp');
    }

    if (customer.emailOpted) {
        enabled.push('Email');
    }

    if (customer.deliveryOpted) {
        enabled.push('Delivery');
    }

    return enabled;
}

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
                current += '""';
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

function CreateLabelDialog({ open, onOpenChange }: CreateLabelDialogProps) {
    const router = useRouter();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const reset = () => {
        setName('');
        setDescription('');
        setError(null);
        setIsSubmitting(false);
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            reset();
        }

        onOpenChange(nextOpen);
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setIsSubmitting(true);

        const result = await createLabel({
            name,
            description: description || undefined,
        });

        setIsSubmitting(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        toast.success('Label created');
        router.refresh();
        reset();
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Create label</DialogTitle>
                    <DialogDescription>
                        Add reusable customer labels for segmentation and filtering.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Unable to create label</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="customer-label-name">Name</Label>
                        <Input
                            id="customer-label-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="High Value"
                            required
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="customer-label-description">Description</Label>
                        <Input
                            id="customer-label-description"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            placeholder="Customers eligible for premium servicing"
                        />
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Creating…' : 'Create label'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ManageCustomerLabelsDialog({
    open,
    onOpenChange,
    customer,
    labels,
}: ManageCustomerLabelsDialogProps) {
    const router = useRouter();
    const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>(customer?.labels.map((label) => label.id) ?? []);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSave = async () => {
        if (!customer) {
            return;
        }

        setError(null);
        setIsSubmitting(true);
        const result = await updateCustomerLabels({
            customerId: customer.id,
            labelIds: selectedLabelIds,
        });
        setIsSubmitting(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        toast.success('Customer labels updated');
        setError(null);
        setIsSubmitting(false);
        router.refresh();
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Manage customer labels</DialogTitle>
                    <DialogDescription>
                        {customer ? buildCustomerDisplayName(customer) : 'Select labels for this customer.'}
                    </DialogDescription>
                </DialogHeader>

                {error ? (
                    <Alert variant="destructive">
                        <HugeiconsIcon icon={Alert02Icon} />
                        <AlertTitle>Unable to update labels</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                ) : null}

                <div className="flex flex-col gap-3">
                    {labels.length > 0 ? (
                        <ToggleGroup
                            type="multiple"
                            variant="outline"
                            spacing={1}
                            value={selectedLabelIds}
                            onValueChange={setSelectedLabelIds}
                            className="flex w-full flex-wrap"
                        >
                            {labels.map((label) => (
                                <ToggleGroupItem key={label.id} value={label.id} size="sm">
                                    {selectedLabelIds.includes(label.id) ? (
                                        <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                                    ) : null}
                                    {label.name}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    ) : (
                        <p className="text-sm text-muted-foreground">Create a label first to assign it to customers.</p>
                    )}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleSave} disabled={!customer || isSubmitting}>
                        {isSubmitting ? 'Saving…' : 'Save labels'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function CustomerImportDialog({ open, onOpenChange }: CustomerImportDialogProps) {
    const router = useRouter();
    const [source, setSource] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [stats, setStats] = useState<CustomerImportStats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const reset = () => {
        setSource('');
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
                setError('The selected CSV file has no data rows.');
                setIsSubmitting(false);
                return;
            }

            const result = await importCustomersCsv({
                rows,
                defaultSource: source || undefined,
            });

            setIsSubmitting(false);

            if (!result.success) {
                setError(result.error);
                return;
            }

            setStats(result.data);
            toast.success('Customer import completed');
            router.refresh();
        } catch {
            setIsSubmitting(false);
            setError('Unable to read the CSV file.');
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Import customers from CSV</DialogTitle>
                    <DialogDescription>
                        Upload customer rows and review how many were inserted, updated, or skipped.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4">
                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Import failed</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="customer-import-source">Default source</Label>
                        <Input
                            id="customer-import-source"
                            value={source}
                            onChange={(event) => setSource(event.target.value)}
                            placeholder="CRM sync"
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="customer-import-file">CSV file</Label>
                        <Input
                            id="customer-import-file"
                            type="file"
                            accept=".csv,text/csv"
                            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                        />
                        <p className="text-xs text-muted-foreground">
                            Supported headers include uid, first_name, last_name, full_name, email, mobile, whatsapp, source, metadata, and labels.
                        </p>
                    </div>

                    {stats ? (
                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle className="text-base">Import summary</CardTitle>
                                <CardDescription>
                                    Processed {stats.totalRows} rows from the uploaded CSV.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                                <div className="rounded-xl border bg-muted/20 px-3 py-3">
                                    <p className="text-xs text-muted-foreground">Rows</p>
                                    <p className="mt-1 text-lg font-medium">{stats.totalRows}</p>
                                </div>
                                <div className="rounded-xl border bg-muted/20 px-3 py-3">
                                    <p className="text-xs text-muted-foreground">Inserted</p>
                                    <p className="mt-1 text-lg font-medium">{stats.insertedCount}</p>
                                </div>
                                <div className="rounded-xl border bg-muted/20 px-3 py-3">
                                    <p className="text-xs text-muted-foreground">Updated</p>
                                    <p className="mt-1 text-lg font-medium">{stats.updatedCount}</p>
                                </div>
                                <div className="rounded-xl border bg-muted/20 px-3 py-3">
                                    <p className="text-xs text-muted-foreground">Invalid</p>
                                    <p className="mt-1 text-lg font-medium">{stats.invalidCount}</p>
                                </div>
                                <div className="rounded-xl border bg-muted/20 px-3 py-3">
                                    <p className="text-xs text-muted-foreground">Labels created</p>
                                    <p className="mt-1 text-lg font-medium">{stats.createdLabelsCount}</p>
                                </div>
                            </CardContent>
                        </Card>
                    ) : null}

                    {stats?.errors.length ? (
                        <Alert>
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Skipped rows</AlertTitle>
                            <AlertDescription>{stats.errors.slice(0, 5).join(' ')}</AlertDescription>
                        </Alert>
                    ) : null}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                    <Button type="button" onClick={handleImport} disabled={isSubmitting}>
                        <HugeiconsIcon icon={Csv01Icon} data-icon="inline-start" />
                        {isSubmitting ? 'Importing…' : 'Import CSV'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function CustomersTable({ customers, labels, filters }: CustomersTableProps) {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [createLabelOpen, setCreateLabelOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [labelDialogCustomer, setLabelDialogCustomer] = useState<CustomerListItem | null>(null);
    const selectedLabelNames = labels
        .filter((label) => customers.labelIds.includes(label.id))
        .map((label) => label.name);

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

    const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const formData = new FormData(event.currentTarget);
        const nextSearch = String(formData.get('q') ?? '').trim();
        updateQuery({ q: nextSearch || null, page: '1' });
    };

    const handleFilterChange = (value: string) => {
        updateQuery({
            filterId: value === 'all' ? null : value,
            page: '1',
        });
    };

    const handleToggleLabel = (labelId: string, checked: boolean) => {
        const next = new Set(customers.labelIds);

        if (checked) {
            next.add(labelId);
        } else {
            next.delete(labelId);
        }

        updateQuery({
            labels: next.size > 0 ? [...next].join(',') : null,
            page: '1',
        });
    };

    const handleResetFilters = () => {
        updateQuery({
            q: null,
            filterId: null,
            labels: null,
            page: '1',
        });
    };

    const handlePageSizeChange = (value: string) => {
        updateQuery({ pageSize: value, page: '1' });
    };

    const handlePageChange = (page: number) => {
        updateQuery({ page: String(page) });
    };

    const showingFrom = customers.totalCount === 0 ? 0 : (customers.page - 1) * customers.pageSize + 1;
    const showingTo = Math.min(customers.totalCount, customers.page * customers.pageSize);

    return (
        <>
            <Card className="rounded-2xl border-border/80">
                <CardHeader className="flex flex-col gap-4 pb-5">
                    <div className="flex flex-col gap-1">
                        <CardTitle>Customers</CardTitle>
                        <CardDescription>
                            Search indexed customer data, combine saved segments with label selections, and manage CSV imports.
                        </CardDescription>
                    </div>

                    <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <form onSubmit={handleSearchSubmit} className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-md">
                                <div className="relative w-full">
                                    <HugeiconsIcon
                                        icon={Search01Icon}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                                    />
                                    <Input
                                        key={customers.search}
                                        name="q"
                                        defaultValue={customers.search}
                                        placeholder="Search by name, email, phone, or mobile..."
                                        className="rounded-xl pl-10"
                                    />
                                </div>
                                <Button type="submit" variant="outline" size="icon" className="rounded-xl" aria-label="Apply customer search">
                                    <HugeiconsIcon icon={FilterHorizontalIcon} />
                                </Button>
                            </form>

                            <div className="flex flex-wrap items-center gap-2">
                                <Select value={customers.filterId ?? 'all'} onValueChange={handleFilterChange}>
                                    <SelectTrigger className="w-72 rounded-xl">
                                        <SelectValue placeholder="All customers" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="all">All customers</SelectItem>
                                            {filters.map((filter) => (
                                                <SelectItem key={filter.id} value={filter.id}>{filter.name}</SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>

                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button type="button" variant="outline" className="rounded-xl">
                                            <HugeiconsIcon icon={FilterHorizontalIcon} data-icon="inline-start" />
                                            Labels{selectedLabelNames.length ? ` (${selectedLabelNames.length})` : ''}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-80">
                                        <DropdownMenuLabel>Filter by labels</DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuGroup>
                                            {labels.length > 0 ? labels.map((label) => (
                                                <DropdownMenuCheckboxItem
                                                    key={label.id}
                                                    checked={customers.labelIds.includes(label.id)}
                                                    onCheckedChange={(checked) => handleToggleLabel(label.id, checked === true)}
                                                >
                                                    <div className="flex flex-col text-left">
                                                        <span>{label.name}</span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {label.customerCount} customers
                                                        </span>
                                                    </div>
                                                </DropdownMenuCheckboxItem>
                                            )) : (
                                                <DropdownMenuItem disabled>No labels available</DropdownMenuItem>
                                            )}
                                        </DropdownMenuGroup>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="outline" onClick={() => setCreateLabelOpen(true)} className="rounded-xl">
                                <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                                Create label
                            </Button>

                            <Button type="button" onClick={() => setImportOpen(true)} className="rounded-xl">
                                <HugeiconsIcon icon={Csv01Icon} data-icon="inline-start" />
                                Import CSV
                            </Button>

                            {(customers.filterId || customers.labelIds.length > 0 || customers.search) ? (
                                <Button type="button" variant="outline" onClick={handleResetFilters} className="rounded-xl">
                                    Reset
                                </Button>
                            ) : null}
                        </div>
                    </div>

                    {(customers.filterName || selectedLabelNames.length > 0) ? (
                        <div className="flex flex-wrap gap-2">
                            {customers.filterName ? <Badge variant="secondary" className="rounded-full">{customers.filterName}</Badge> : null}
                            {customers.filterSummary ? <Badge variant="outline" className="rounded-full">{customers.filterSummary}</Badge> : null}
                            {selectedLabelNames.map((labelName) => (
                                <Badge key={labelName} variant="outline" className="rounded-full">Label: {labelName}</Badge>
                            ))}
                        </div>
                    ) : null}
                </CardHeader>

                <CardContent className="flex flex-col gap-4">
                    <div className="overflow-x-auto rounded-xl border border-border/80">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>UID</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Contact</TableHead>
                                    <TableHead>Labels</TableHead>
                                    <TableHead>Opt-ins</TableHead>
                                    <TableHead>Source</TableHead>
                                    <TableHead>Updated</TableHead>
                                    <TableHead className="w-14" />
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {customers.items.length > 0 ? customers.items.map((customer) => {
                                    const optIns = formatOptInSummary(customer);

                                    return (
                                        <TableRow key={customer.id}>
                                            <TableCell className="font-medium">{customer.uid}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-1">
                                                    <span className="font-medium">{buildCustomerDisplayName(customer)}</span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {customer.firstName || customer.lastName
                                                            ? [customer.firstName, customer.lastName].filter(Boolean).join(' ')
                                                            : 'Name sourced from full name'}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-1 text-sm">
                                                    <span>{customer.email || 'No email'}</span>
                                                    <span className="text-muted-foreground">
                                                        {customer.mobile || customer.whatsapp || 'No phone details'}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {customer.labels.length > 0 ? customer.labels.map((label) => (
                                                        <Badge key={label.id} variant="outline">{label.name}</Badge>
                                                    )) : (
                                                        <span className="text-sm text-muted-foreground">No labels</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {optIns.length > 0 ? optIns.map((item) => (
                                                        <Badge key={item} variant="secondary">{item}</Badge>
                                                    )) : (
                                                        <span className="text-sm text-muted-foreground">No opt-ins</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>{customer.source || 'Manual'}</TableCell>
                                            <TableCell>{dateFormatter.format(new Date(customer.updatedAt))}</TableCell>
                                            <TableCell>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" aria-label="Customer actions">
                                                            <HugeiconsIcon icon={MoreVerticalIcon} />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onSelect={() => setLabelDialogCustomer(customer)}>
                                                            Manage labels
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    );
                                }) : (
                                    <TableRow>
                                        <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                                            No customers match the current search, saved filter, and label selection.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-muted-foreground">
                            Showing {showingFrom} to {showingTo} of {customers.totalCount} customers
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">Rows</span>
                                <Select value={String(customers.pageSize)} onValueChange={handlePageSizeChange}>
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
                                    disabled={customers.page <= 1}
                                    onClick={() => handlePageChange(customers.page - 1)}
                                >
                                    Previous
                                </Button>
                                <span className="min-w-24 text-center text-sm text-muted-foreground">
                                    Page {customers.page} of {customers.totalPages}
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={customers.page >= customers.totalPages}
                                    onClick={() => handlePageChange(customers.page + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <CreateLabelDialog open={createLabelOpen} onOpenChange={setCreateLabelOpen} />
            <CustomerImportDialog open={importOpen} onOpenChange={setImportOpen} />
            <ManageCustomerLabelsDialog
                key={labelDialogCustomer?.id ?? 'customer-labels'}
                open={Boolean(labelDialogCustomer)}
                onOpenChange={(open) => {
                    if (!open) {
                        setLabelDialogCustomer(null);
                    }
                }}
                customer={labelDialogCustomer}
                labels={labels}
            />
        </>
    );
}