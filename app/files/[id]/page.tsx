import { notFound } from 'next/navigation';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { AppHeader } from '@/components/shared/AppHeader';
import { Badge } from '@/components/ui/badge';
import { FileExplorer } from '@/components/files/FileExplorer';
import { getFileExplorerData } from '@/app/actions/file_actions';

type FilesFolderPageProps = {
    params: Promise<{ id: string }>;
};

export default async function FilesFolderPage({ params }: FilesFolderPageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.files);
    const { id } = await params;
    const explorer = await getFileExplorerData(id);

    if (!explorer.success) {
        notFound();
    }

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <div className="flex flex-col gap-2">
                    <Badge variant="secondary" className="w-fit">Files</Badge>
                    <h1 className="font-heading text-3xl font-medium text-foreground">Folder explorer</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Navigate private folders, upload files, and manage node access.
                    </p>
                </div>

                <FileExplorer
                    currentFolder={explorer.data.currentFolder}
                    path={explorer.data.path}
                    nodes={explorer.data.children}
                    canUpload={session.permissions.includes('files:upload') || session.permissions.includes('files:manage')}
                />
            </div>
        </div>
    );
}
