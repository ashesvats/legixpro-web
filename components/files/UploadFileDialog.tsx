'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { uploadFileAction } from '@/app/actions/file_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type UploadFileDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    folderId: string;
};

export function UploadFileDialog({ open, onOpenChange, folderId }: UploadFileDialogProps) {
    const router = useRouter();
    const [file, setFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!file) {
            setError('Select a file to upload.');
            return;
        }

        setError(null);
        setIsSubmitting(true);

        const formData = new FormData();
        formData.set('folderId', folderId);
        formData.set('file', file);

        const result = await uploadFileAction(formData);
        setIsSubmitting(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        setFile(null);
        onOpenChange(false);
        router.refresh();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Upload file</DialogTitle>
                    <DialogDescription>
                        Files are stored privately under storage/files and linked in the catalog.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={onSubmit} className="space-y-4">
                    {error && (
                        <Alert variant="destructive">
                            <AlertTitle>Cannot upload file</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="space-y-1.5">
                        <Label htmlFor="upload-file">Select file</Label>
                        <Input
                            id="upload-file"
                            type="file"
                            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                            required
                        />
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Uploading…' : 'Upload file'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
