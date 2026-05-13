'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { archiveNodeAction } from '@/app/actions/file_actions';
import { RenameNodeDialog } from '@/components/files/RenameNodeDialog';
import { Button } from '@/components/ui/button';
import type { FileNodeItem } from '@/lib/files/file-types';

type FileNodeActionsProps = {
    node: FileNodeItem;
};

export function FileNodeActions({ node }: FileNodeActionsProps) {
    const router = useRouter();
    const [renameOpen, setRenameOpen] = useState(false);
    const [isArchiving, setIsArchiving] = useState(false);

    const onArchive = async () => {
        setIsArchiving(true);
        const result = await archiveNodeAction({ nodeId: node.id });
        setIsArchiving(false);

        if (result.success) {
            router.refresh();
        }
    };

    return (
        <>
            <div className="flex items-center gap-2">
                {node.type === 'FILE' ? (
                    <Button asChild size="sm" variant="outline">
                        <Link href={`/files/${node.id}/download`}>Download</Link>
                    </Button>
                ) : null}
                <Button size="sm" variant="outline" onClick={() => setRenameOpen(true)}>
                    Rename
                </Button>
                <Button asChild size="sm" variant="outline">
                    <Link href={`/files/${node.id}/permissions`}>Permissions</Link>
                </Button>
                <Button size="sm" variant="secondary" onClick={onArchive} disabled={isArchiving}>
                    {isArchiving ? 'Archiving…' : 'Archive'}
                </Button>
            </div>

            <RenameNodeDialog
                key={`${node.id}:${node.name}:${renameOpen ? 'open' : 'closed'}`}
                open={renameOpen}
                onOpenChange={setRenameOpen}
                nodeId={node.id}
                currentName={node.name}
                nodeType={node.type}
            />
        </>
    );
}
