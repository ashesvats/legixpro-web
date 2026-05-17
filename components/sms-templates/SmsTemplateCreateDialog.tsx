'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AddToListIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { createSmsTemplate } from '@/app/actions/sms_template_actions';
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
import { toast } from 'sonner';

type SmsTemplateCreateDialogProps = {
    trigger?: React.ReactNode;
};

export function SmsTemplateCreateDialog({ trigger }: SmsTemplateCreateDialogProps) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        startTransition(async () => {
            const response = await createSmsTemplate({ name });

            if (!response.success) {
                setError(response.error);
                toast.error('Template not created', { description: response.error });
                return;
            }

            toast.success('SMS template created');
            setOpen(false);
            setName('');
            router.push(`/sms-templates/${response.data.id}/edit`);
            router.refresh();
        });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
            <DialogContent>
                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <DialogHeader>
                        <DialogTitle>Create SMS template</DialogTitle>
                        <DialogDescription>Enter a template name and continue in the dedicated editor.</DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="new-sms-template-name">Template name</Label>
                        <Input
                            id="new-sms-template-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Monthly reminder SMS"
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