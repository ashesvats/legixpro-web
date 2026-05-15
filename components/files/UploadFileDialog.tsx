'use client';

import { SelectFile } from '@/components/shared/SelectFile';
import type { FilePickerOptions, SelectedFile } from '@/lib/files/file-browser-service';

type UploadFileDialogProps = {
    confirmLabel?: string;
    description?: string;
    folderId?: string;
    onSelect?: (files: SelectedFile[]) => void | Promise<void>;
    onSelectionChange?: (files: SelectedFile[]) => void | Promise<void>;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pickerOptions?: FilePickerOptions;
    title?: string;
};

export function UploadFileDialog({
    confirmLabel = 'Upload selected files',
    description = 'Select files from your device. Files are stored privately under storage/files and linked in the catalog.',
    folderId,
    onSelect,
    onSelectionChange,
    open,
    onOpenChange,
    pickerOptions = { multiple: true },
    title = 'Upload file',
}: UploadFileDialogProps) {
    return (
        <SelectFile
            open={open}
            onOpenChange={onOpenChange}
            showTrigger={false}
            title={title}
            description={description}
            confirmLabel={confirmLabel}
            pickerOptions={pickerOptions}
            uploadFolderId={folderId}
            onSelect={onSelect}
            onSelectionChange={onSelectionChange}
        />
    );
}
