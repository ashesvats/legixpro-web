'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { listEmailTemplatePreviewCustomers } from '@/app/actions/email_template_actions';
import type { EmailTemplatePreviewCustomer } from '@/components/email-templates/email-template-create.types';
import { useEmailTemplateCreateStore } from '@/stores/emailTemplateCreateStore';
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
import { Alert02Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { toast } from 'sonner';

type EmailTemplateSelectCustomerDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

function customerContact(customer: EmailTemplatePreviewCustomer): string {
    return customer.email ?? customer.mobile ?? customer.whatsapp ?? 'No contact saved';
}

export function EmailTemplateSelectCustomerDialog({ open, onOpenChange }: EmailTemplateSelectCustomerDialogProps) {
    const selectedCustomer = useEmailTemplateCreateStore((state) => state.selectedCustomer);
    const setSelectedCustomer = useEmailTemplateCreateStore((state) => state.setSelectedCustomer);
    const [search, setSearch] = useState('');
    const [customers, setCustomers] = useState<EmailTemplatePreviewCustomer[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const loadCustomers = useCallback((nextSearch = search) => {
        setError(null);
        startTransition(async () => {
            try {
                const response = await listEmailTemplatePreviewCustomers({ search: nextSearch, pageSize: 10 });
                setCustomers(response.items);
                setTotalCount(response.totalCount);
            } catch (loadError) {
                const message = loadError instanceof Error ? loadError.message : 'Unable to load customers.';
                setError(message);
                toast.error('Customer search failed', { description: message });
            }
        });
    }, [search]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const loadInitialCustomers = async () => {
            await Promise.resolve();
            loadCustomers('');
        };

        void loadInitialCustomers();
    }, [open, loadCustomers]);

    const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        loadCustomers(search);
    };

    const handleSelect = (customer: EmailTemplatePreviewCustomer) => {
        setSelectedCustomer(customer);
        toast.success('Preview customer selected', { description: customer.fullName || customer.uid });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Select customer</DialogTitle>
                    <DialogDescription>Choose a customer record to render the email preview.</DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4">
                    <form onSubmit={handleSearchSubmit} className="flex gap-2">
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search by name, UID, email, or mobile"
                        />
                        <Button type="submit" variant="outline" disabled={isPending}>
                            <HugeiconsIcon icon={Search01Icon} data-icon="inline-start" />
                            Search
                        </Button>
                    </form>

                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Unable to load customers</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="max-h-120 overflow-y-auto rounded-xl border">
                        {customers.length === 0 ? (
                            <div className="flex min-h-40 items-center justify-center p-6 text-sm text-muted-foreground">
                                {isPending ? 'Loading customers...' : 'No customers found.'}
                            </div>
                        ) : (
                            <div className="divide-y">
                                {customers.map((customer) => {
                                    const isSelected = customer.id === selectedCustomer.id;

                                    return (
                                        <button
                                            key={customer.id}
                                            type="button"
                                            className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-muted/50"
                                            onClick={() => handleSelect(customer)}
                                        >
                                            <div className="flex min-w-0 flex-col gap-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-medium text-foreground">{customer.fullName || customer.uid}</span>
                                                    <Badge variant="secondary">{customer.uid}</Badge>
                                                </div>
                                                <span className="text-sm text-muted-foreground">{customerContact(customer)}</span>
                                                {customer.source ? (
                                                    <span className="text-xs text-muted-foreground">Source: {customer.source}</span>
                                                ) : null}
                                            </div>
                                            {isSelected ? <HugeiconsIcon icon={Tick02Icon} className="text-primary" /> : null}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                <DialogFooter className="items-center justify-between sm:justify-between">
                    <span className="text-xs text-muted-foreground">Showing {customers.length} of {totalCount} customers</span>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
