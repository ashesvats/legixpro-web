'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createCustomerFilter, type CustomerFilterListItem } from '@/app/actions/customer_actions';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Add01Icon, Alert02Icon, FilterHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

const DEFAULT_FILTER_DEFINITION = JSON.stringify(
    {
        version: 1,
        root: {
            type: 'group',
            operator: 'and',
            conditions: [
                {
                    type: 'boolean',
                    field: 'mobileOpted',
                    operator: 'is',
                    value: true,
                },
                {
                    type: 'labels',
                    operator: 'hasAnyOf',
                    labelIds: [],
                },
                {
                    type: 'date',
                    field: 'createdAt',
                    operator: 'between',
                    value: {
                        from: '2026-01-01',
                        to: '2026-01-31',
                    },
                },
            ],
        },
    },
    null,
    2,
);

type CustomerFiltersPanelProps = {
    filters: CustomerFilterListItem[];
};

type CreateCustomerFilterDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

function CreateCustomerFilterDialog({ open, onOpenChange }: CreateCustomerFilterDialogProps) {
    const router = useRouter();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [definition, setDefinition] = useState(DEFAULT_FILTER_DEFINITION);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const reset = () => {
        setName('');
        setDescription('');
        setDefinition(DEFAULT_FILTER_DEFINITION);
        setError(null);
        setIsSubmitting(false);
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            reset();
        }

        onOpenChange(nextOpen);
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        setError(null);

        const result = await createCustomerFilter({
            name,
            description,
            definition,
        });

        if (!result.success) {
            setError(result.error);
            setIsSubmitting(false);
            return;
        }

        toast.success('Customer filter saved.');
        router.refresh();
        handleOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Create customer filter</DialogTitle>
                    <DialogDescription>
                        Save a versioned JSON filter definition now so a visual rule builder can target the same structure later.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-2">
                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-name">Name</Label>
                        <Input
                            id="customer-filter-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Mobile customers with onboarding labels"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-description">Description</Label>
                        <Input
                            id="customer-filter-description"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            placeholder="Optional context for other users"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="customer-filter-definition">Filter JSON</Label>
                        <Textarea
                            id="customer-filter-definition"
                            value={definition}
                            onChange={(event) => setDefinition(event.target.value)}
                            className="min-h-96 font-mono text-xs"
                            spellCheck={false}
                        />
                        <p className="text-xs text-muted-foreground">
                            Supported fields currently cover opt-ins, label operators, and created or updated date rules with nested and/or groups.
                        </p>
                    </div>

                    {error ? (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} data-icon="alert" />
                            <AlertTitle>Unable to save filter</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
                        <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                        {isSubmitting ? 'Saving…' : 'Save filter'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function CustomerFiltersPanel({ filters }: CustomerFiltersPanelProps) {
    const [createOpen, setCreateOpen] = useState(false);

    return (
        <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                <Card>
                    <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                            <CardTitle>Saved customer filters</CardTitle>
                            <CardDescription>
                                Filters are shared across users and stored as JSON definitions that can later power a GUI rule builder.
                            </CardDescription>
                        </div>

                        <Button type="button" onClick={() => setCreateOpen(true)}>
                            <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                            New filter
                        </Button>
                    </CardHeader>

                    <CardContent className="grid gap-4">
                        {filters.length > 0 ? filters.map((filter) => (
                            <div key={filter.id} className="rounded-2xl border p-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-medium text-foreground">{filter.name}</h3>
                                            <Badge variant="secondary">v{filter.definition.version}</Badge>
                                        </div>
                                        {filter.description ? (
                                            <p className="text-sm text-muted-foreground">{filter.description}</p>
                                        ) : null}
                                    </div>

                                    <div className="text-xs text-muted-foreground sm:text-right">
                                        <div>Updated {dateFormatter.format(new Date(filter.updatedAt))}</div>
                                        <div>{filter.updatedByName ? `by ${filter.updatedByName}` : 'Shared filter'}</div>
                                    </div>
                                </div>

                                <div className="mt-4 grid gap-3">
                                    <div className="rounded-xl bg-muted/50 p-3 text-sm text-foreground">
                                        {filter.summary}
                                    </div>

                                    <pre className="overflow-x-auto rounded-xl border bg-background p-3 text-xs text-muted-foreground">
                                        {JSON.stringify(filter.definition, null, 2)}
                                    </pre>
                                </div>
                            </div>
                        )) : (
                            <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                                No saved customer filters yet. Create one to segment customers by opt-ins, labels, and dates.
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <HugeiconsIcon icon={FilterHorizontalIcon} />
                            Filter JSON contract
                        </CardTitle>
                        <CardDescription>
                            The first version uses raw JSON. Future GUI work should target this structure instead of introducing a separate filter format.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm text-muted-foreground">
                        <div className="rounded-xl bg-muted/50 p-3">
                            Root fields: <span className="font-mono text-foreground">version</span>, <span className="font-mono text-foreground">root</span>
                        </div>
                        <div className="rounded-xl bg-muted/50 p-3">
                            Group node: <span className="font-mono text-foreground">type: group</span> with <span className="font-mono text-foreground">operator: and | or</span>
                        </div>
                        <div className="rounded-xl bg-muted/50 p-3">
                            Condition nodes: boolean opt-ins, labels with any/all/none operators, and date rules on <span className="font-mono text-foreground">createdAt</span> or <span className="font-mono text-foreground">updatedAt</span>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border bg-background p-3 text-xs text-muted-foreground">
                            {DEFAULT_FILTER_DEFINITION}
                        </pre>
                    </CardContent>
                </Card>
            </div>

            <CreateCustomerFilterDialog open={createOpen} onOpenChange={setCreateOpen} />
        </>
    );
}