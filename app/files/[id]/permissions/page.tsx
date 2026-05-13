import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { AppHeader } from '@/components/shared/AppHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FilePermissionsDialog } from '@/components/files/FilePermissionsDialog';
import {
    getAccessPrincipalsAction,
    getNodeForDetailsAction,
    listAccessRulesAction,
} from '@/app/actions/file_actions';

type FilePermissionsPageProps = {
    params: Promise<{ id: string }>;
};

export default async function FilePermissionsPage({ params }: FilePermissionsPageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.filesPermissions);
    const { id } = await params;

    const [nodeResult, rulesResult, principalsResult] = await Promise.all([
        getNodeForDetailsAction(id),
        listAccessRulesAction(id),
        getAccessPrincipalsAction(),
    ]);

    if (!nodeResult.success || !rulesResult.success || !principalsResult.success) {
        notFound();
    }

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-2">
                        <Badge variant="secondary" className="w-fit">Permissions</Badge>
                        <h1 className="font-heading text-3xl font-medium text-foreground">{nodeResult.data.name}</h1>
                        <p className="max-w-3xl text-sm text-muted-foreground">
                            Manage allow/deny ACL rules for this node.
                        </p>
                    </div>

                    <Button asChild variant="outline">
                        <Link href={nodeResult.data.parentId ? `/files/${nodeResult.data.parentId}` : '/files'}>Back to explorer</Link>
                    </Button>
                </div>

                <FilePermissionsDialog
                    fileNodeId={id}
                    initialRules={rulesResult.data}
                    users={principalsResult.data.users}
                    roles={principalsResult.data.roles}
                />
            </div>
        </div>
    );
}
