'use client';

import { StorageFileSelector } from '@/components/files/StorageFileSelector';
import { useStorageFileSelectorStore } from '@/stores/storageFileSelectorStore';

export function StorageFileSelectorHost() {
    const isOpen = useStorageFileSelectorStore((state) => state.isOpen);
    const options = useStorageFileSelectorStore((state) => state.options);
    const closeStorageFileSelector = useStorageFileSelectorStore((state) => state.closeStorageFileSelector);
    const selectStorageFile = useStorageFileSelectorStore((state) => state.selectStorageFile);

    if (!isOpen) {
        return null;
    }

    return (
        <StorageFileSelector
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) {
                    closeStorageFileSelector();
                }
            }}
            title={options.title}
            description={options.description}
            allowedExtensions={options.allowedExtensions}
            allowedMimeTypes={options.allowedMimeTypes}
            allowFolderSelection={options.allowFolderSelection}
            basePath={options.basePath}
            recentOnly={options.recentOnly}
            confirmLabel={options.confirmLabel}
            onSelect={selectStorageFile}
        />
    );
}
