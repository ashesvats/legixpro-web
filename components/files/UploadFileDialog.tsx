'use client';

import { SelectFile } from '@/components/shared/SelectFile';

type UploadFileDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    folderId: string;
};

export function UploadFileDialog({ open, onOpenChange, folderId }: UploadFileDialogProps) {
    return (
        <SelectFile
            open={open}
            onOpenChange={onOpenChange}
            showTrigger={false}
            title="Upload file"
            description="Select files from your device. Files are stored privately under storage/files and linked in the catalog."
            confirmLabel="Upload selected files"
            pickerOptions={{ multiple: true }}
            uploadFolderId={folderId}
        />
    );
}
