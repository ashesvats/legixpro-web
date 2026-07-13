import { requireAccessPolicy } from '@/lib/auth';
import { listPermissions, listUsers, listRoles } from '@/app/actions/user_actions';
import { UsersTable } from '@/components/users/UsersTable';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { HugeiconsIcon } from '@hugeicons/react';
import { SecurityLockIcon, Tick02Icon, UserGroupIcon } from '@hugeicons/core-free-icons';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';

export default async function UsersPage() {
    await requireAccessPolicy(ACCESS_POLICIES.pages.users);

    const [users, roles, permissions] = await Promise.all([listUsers(), listRoles(), listPermissions()]);
    const activeUsers = users.filter((user) => user.isActive).length;

    return (
        <div className="flex min-h-0 flex-1 flex-col bg-background">
            <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background">
                <div className="flex flex-1 items-center gap-2 px-3">
                    <SidebarTrigger />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbPage className="line-clamp-1">Users</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <main className="flex min-h-0 flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
                <div className="flex flex-col gap-2">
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
            </main>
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
