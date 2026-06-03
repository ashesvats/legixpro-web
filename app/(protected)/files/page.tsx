import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { AppHeader } from '@/components/shared/AppHeader';
import { Badge } from '@/components/ui/badge';
import { FileExplorer } from '@/components/files/FileExplorer';
import { getFileExplorerData } from '@/app/actions/file_actions';
import { SiteHeader } from '@/components/shared/SiteHeader';

export default async function FilesPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.files);
    const explorer = await getFileExplorerData();

    return (
        <div className="min-h-screen bg-background">
            <SiteHeader breadcrumbs={[
                { label: 'Files & Storage', href: '/files' },
            ]} />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <div className="flex flex-col gap-2">
                    <Badge variant="secondary" className="w-fit">Files</Badge>
                    <h1 className="font-heading text-3xl font-medium text-foreground">Private file catalog</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Browse folders and file references backed by private disk storage under storage/files.
                    </p>
                </div>

                {explorer.success ? (
                    <FileExplorer
                        currentFolder={explorer.data.currentFolder}
                        path={explorer.data.path}
                        nodes={explorer.data.children}
                        canUpload={session.permissions.includes('files:upload') || session.permissions.includes('files:manage')}
                    />
                ) : (
                    <div className="rounded-xl border border-dashed px-4 py-8 text-sm text-destructive">
                        {explorer.error}
                    </div>
                )}
            </div>
        </div>
    );
}
