import Link from 'next/link';
import { requireAccessPolicy } from '@/lib/auth';
import { listPermissions, listUsers, listRoles } from '@/app/actions/user_actions';
import { AppHeader } from '@/components/shared/AppHeader';
import { UsersTable } from '@/components/users/UsersTable';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { Badge } from '@/components/ui/badge';
import { HugeiconsIcon } from '@hugeicons/react';
import { SecurityLockIcon, Tick02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function UsersPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.users);

    const [users, roles, permissions] = await Promise.all([listUsers(), listRoles(), listPermissions()]);
    const activeUsers = users.filter((user) => user.isActive).length;

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="min-h-0 flex-1 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80  w-full px-4 py-1">
                <div className="mx-auto w-full">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/dashboard">Dashboard</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Users</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">

                <div className="flex flex-col gap-2">
                    <Badge variant="secondary" className="w-fit">Administration</Badge>
                    <h1 className="font-heading text-3xl font-medium text-foreground">User management</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Create user accounts, manage role assignments, and control account status from a single admin view.
                    </p>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                    <SummaryCard label="Total users" value={String(users.length)} icon={UserGroupIcon} />
                    <SummaryCard label="Active users" value={String(activeUsers)} icon={Tick02Icon} />
                    <SummaryCard label="Available roles" value={String(roles.length)} icon={SecurityLockIcon} />
                </div>

                <UsersTable users={users} roles={roles} permissions={permissions} />
            </div>
        </div>
    );
}

type SummaryCardProps = {
    label: string;
    value: string;
    icon: typeof UserGroupIcon;
};

function SummaryCard({ label, value, icon }: SummaryCardProps) {
    return (
        <Card className="shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs uppercase tracking-wide">{label}</CardDescription>
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <HugeiconsIcon icon={icon} size={16} />
                </div>
            </CardHeader>
            <CardContent className="pt-0">
                <CardTitle className="text-2xl">{value}</CardTitle>
            </CardContent>
        </Card>
    );
}
