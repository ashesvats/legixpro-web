'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { renameNodeAction } from '@/app/actions/file_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type RenameNodeDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    nodeId: string;
    currentName: string;
    nodeType: 'FOLDER' | 'FILE';
};

export function RenameNodeDialog({ open, onOpenChange, nodeId, currentName, nodeType }: RenameNodeDialogProps) {
    const router = useRouter();
    const [name, setName] = useState(currentName);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setIsSubmitting(true);

        const result = await renameNodeAction({ nodeId, name });
        setIsSubmitting(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        onOpenChange(false);
        router.refresh();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Rename {nodeType.toLowerCase()}</DialogTitle>
                    <DialogDescription>
                        Update the catalog name without changing the private storage path.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={onSubmit} className="space-y-4">
                    {error ? (
                        <Alert variant="destructive">
                            <AlertTitle>Cannot rename item</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="space-y-1.5">
                        <Label htmlFor={`rename-${nodeId}`}>Name</Label>
                        <Input
                            id={`rename-${nodeId}`}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            required
                        />
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Saving…' : 'Rename'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
