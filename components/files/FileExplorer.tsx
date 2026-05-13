import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileBreadcrumbs } from '@/components/files/FileBreadcrumbs';
import { FileToolbar } from '@/components/files/FileToolbar';
import { FileTable } from '@/components/files/FileTable';
import { FileDetailsPanel } from '@/components/files/FileDetailsPanel';
import type { FileNodeItem, FileNodePathItem } from '@/lib/files/file-types';

type FileExplorerProps = {
    currentFolder: FileNodeItem | null;
    path: FileNodePathItem[];
    nodes: FileNodeItem[];
    canUpload: boolean;
};

export function FileExplorer({ currentFolder, path, nodes, canUpload }: FileExplorerProps) {
    return (
        <div className="space-y-4">
            <FileBreadcrumbs path={path} />
            <FileToolbar currentFolderId={currentFolder?.id} canUpload={canUpload} />

            <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            {currentFolder ? currentFolder.name : 'Root catalog'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <FileTable nodes={nodes} />
                    </CardContent>
                </Card>

                <FileDetailsPanel node={currentFolder} />
            </div>
        </div>
    );
}
