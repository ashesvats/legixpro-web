'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createEmailTemplate } from '@/app/actions/email_template_actions';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AddToListIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { toast } from 'sonner';

type EmailTemplateCreateDialogProps = {
    trigger?: React.ReactNode;
    defaultOpen?: boolean;
};

export function EmailTemplateCreateDialog({ trigger, defaultOpen = false }: EmailTemplateCreateDialogProps) {
    const router = useRouter();
    const [open, setOpen] = useState(defaultOpen);
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        startTransition(async () => {
            const response = await createEmailTemplate({ name });

            if (!response.success) {
                setError(response.error);
                toast.error('Template not created', { description: response.error });
                return;
            }

            toast.success('Email template created');
            setOpen(false);
            router.push(`/email-templates/${response.data.id}/edit`);
            router.refresh();
        });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
            <DialogContent>
                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <DialogHeader>
                        <DialogTitle>Create email template</DialogTitle>
                        <DialogDescription>Enter a template name to start editing.</DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="new-email-template-name">Template name</Label>
                        <Input
                            id="new-email-template-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Monthly statement email"
                            autoFocus
                        />
                        {error ? <p className="text-xs text-destructive">{error}</p> : null}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending}>
                            <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                            {isPending ? 'Creating...' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
