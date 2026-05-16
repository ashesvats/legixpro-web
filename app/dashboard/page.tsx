import Link from 'next/link';
import { requireAccessPolicy } from '@/lib/auth';
import { logout } from '@/app/actions/auth_actions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
    UserMultiple02Icon,
    LegalDocument01Icon,
    TransactionIcon,
    Settings01Icon,
    FolderFileStorageIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type NavItem = {
    href: string;
    label: string;
    description: string;
    icon: typeof UserMultiple02Icon;
};

const NAV_ITEMS: NavItem[] = [
    {
        href: '/users',
        label: 'Users',
        description: 'Manage accounts, roles & permissions',
        icon: UserMultiple02Icon,
    },
    {
        href: '/statement-template',
        label: ' Statement Templates',
        description: 'Build & preview bank statement templates',
        icon: LegalDocument01Icon,
    },
    {
        href: '/transactions',
        label: 'Transactions',
        description: 'View and export transaction records',
        icon: TransactionIcon,
    },
    {
        href: '/files',
        label: 'Files',
        description: 'Browse the private file catalog and manage access',
        icon: FolderFileStorageIcon,
    },
    {
        href: '/workflows',
        label: 'Workflows',
        description: 'Design schedule, audience, and delivery channel flows',
        icon: Settings01Icon,
    },
];

export default async function DashboardPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.dashboard);
    const formatter = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });

    const displayName = session.user.firstName
        ? `${session.user.firstName}${session.user.lastName ? ' ' + session.user.lastName : ''}`
        : session.user.email;

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-2">
                            <Badge variant="secondary" className="w-fit">Workspace</Badge>
                            <CardTitle className="text-3xl">Dashboard</CardTitle>
                            <CardDescription>
                                Review access, navigate to core workflows, and manage the LedgixPro platform.
                            </CardDescription>
                        </div>
                        <CardAction className="flex items-center gap-3">
                            <div className="hidden text-right md:flex md:flex-col md:items-end md:gap-2">
                                <p className="text-sm font-medium text-foreground">{displayName}</p>
                                <div className="flex flex-wrap justify-end gap-2">
                                    {session.roles.map((role) => (
                                        <Badge key={role} variant="secondary">{role}</Badge>
                                    ))}
                                </div>
                            </div>
                            <LogoutButton />
                        </CardAction>
                    </CardHeader>
                    <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1">
                                <p className="text-sm text-muted-foreground">Signed in as</p>
                                <p className="text-lg font-medium text-foreground">{displayName}</p>
                                <p className="text-sm text-muted-foreground">{session.user.email}</p>
                            </div>
                            {session.permissions.length > 0 && (
                                <div className="flex flex-col gap-3">
                                    <p className="text-sm text-muted-foreground">Current permissions</p>
                                    <div className="flex flex-wrap gap-2">
                                        {session.permissions.slice(0, 6).map((permission) => (
                                            <Badge key={permission} variant="outline">{permission}</Badge>
                                        ))}
                                        {session.permissions.length > 6 && (
                                            <Badge variant="outline">+{session.permissions.length - 6} more</Badge>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
                            <MetricCard label="Assigned roles" value={String(session.roles.length)} />
                            <MetricCard label="Granted permissions" value={String(session.permissions.length)} />
                            <MetricCard label="Session expires" value={formatter.format(session.expiresAt)} />
                        </div>
                    </CardContent>
                </Card>

                <section className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <h2 className="font-heading text-xl font-medium text-foreground">Quick access</h2>
                            <p className="text-sm text-muted-foreground">
                                Jump to the primary operating areas for administration and review.
                            </p>
                        </div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        {NAV_ITEMS.map((item) => (
                            <Card key={item.href} className="h-full">
                                <CardHeader>
                                    <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-primary">
                                        <HugeiconsIcon icon={item.icon} size={20} />
                                    </div>
                                    <CardTitle>{item.label}</CardTitle>
                                    <CardDescription>{item.description}</CardDescription>
                                </CardHeader>
                                <CardFooter>
                                    <Button asChild variant="outline" className="w-full">
                                        <Link href={item.href}>Open section</Link>
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                </section>

                <Card>
                    <CardHeader>
                        <CardTitle>Session summary</CardTitle>
                        <CardDescription>
                            Current access snapshot for this authenticated workspace session.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <div className="grid gap-4 md:grid-cols-3">
                            <SessionField label="Account email" value={session.user.email} />
                            <SessionField label="Access roles" value={session.roles.join(', ') || 'No roles assigned'} />
                            <SessionField label="Expiry time" value={formatter.format(session.expiresAt)} />
                        </div>
                        <Separator />
                        <p className="text-sm text-muted-foreground">
                            Use the quick access cards above to manage users, templates, transaction data, and platform settings.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

type MetricCardProps = {
    label: string;
    value: string;
};

function MetricCard({ label, value }: MetricCardProps) {
    return (
        <div className="rounded-xl border bg-muted/30 px-4 py-3">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-lg font-medium text-foreground">{value}</p>
        </div>
    );
}

type SessionFieldProps = {
    label: string;
    value: string;
};

function SessionField({ label, value }: SessionFieldProps) {
    return (
        <div className="flex flex-col gap-1 rounded-xl border bg-muted/20 px-4 py-3">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-sm font-medium text-foreground">{value}</p>
        </div>
    );
}

function LogoutButton() {
    return (
        <form action={logout}>
            <Button variant="outline" type="submit">
                Logout
            </Button>
        </form>
    );
}
