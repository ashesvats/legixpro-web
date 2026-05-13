'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CreateFolderDialog } from '@/components/files/CreateFolderDialog';
import { UploadFileDialog } from '@/components/files/UploadFileDialog';

type FileToolbarProps = {
    currentFolderId?: string;
    canUpload: boolean;
};

export function FileToolbar({ currentFolderId, canUpload }: FileToolbarProps) {
    const [createOpen, setCreateOpen] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setCreateOpen(true)} disabled={!canUpload}>
                Create folder
            </Button>
            <Button variant="outline" onClick={() => setUploadOpen(true)} disabled={!canUpload || !currentFolderId}>
                Upload file
            </Button>

            <CreateFolderDialog
                open={createOpen}
                onOpenChange={setCreateOpen}
                parentId={currentFolderId}
            />

            {currentFolderId ? (
                <UploadFileDialog
                    open={uploadOpen}
                    onOpenChange={setUploadOpen}
                    folderId={currentFolderId}
                />
            ) : null}
        </div>
    );
}
