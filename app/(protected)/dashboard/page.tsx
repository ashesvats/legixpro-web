import Link from 'next/link';
import { requireAccessPolicy } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
    UserMultiple02Icon,
    UserGroupIcon,
    LegalDocument01Icon,
    TransactionIcon,
    FolderFileStorageIcon,
    Settings01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { SidebarTrigger } from '@/components/ui/sidebar';

type NavItem = {
    href: string;
    label: string;
    description: string;
    icon: typeof UserMultiple02Icon;
    badgeLabel?: string;
};

type QuickActionSection = {
    title: string;
    description: string;
    items: NavItem[];
};

const CORE_NAV_ITEMS: NavItem[] = [
    {
        href: '/users',
        label: 'Users',
        description: 'Manage accounts, roles & permissions',
        icon: UserMultiple02Icon,
    },
    {
        href: '/customers',
        label: 'Customers',
        description: 'Search, import, and label customer records',
        icon: UserGroupIcon,
    },
    {
        href: '/statement-template',
        label: 'Statement templates',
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
];

const COMMUNICATION_TEMPLATE_ITEMS: NavItem[] = [
    {
        href: '/email-templates',
        label: 'Email Template',
        description: 'Compose MJML templates with customer and template-level variables',
        icon: LegalDocument01Icon,
        badgeLabel: 'Communication Template',
    },
    {
        href: '/whatsapp-templates',
        label: 'WhatsApp Template',
        description: 'Use Facebook library templates and map placeholders to customer fields',
        icon: Settings01Icon,
        badgeLabel: 'Communication Template',
    },
    {
        href: '/sms-templates',
        label: 'SMS Template',
        description: 'Write SMS templates with customer fields, template variables, and links',
        icon: TransactionIcon,
        badgeLabel: 'Communication Template',
    },
];

const QUICK_ACTION_SECTIONS: QuickActionSection[] = [
    {
        title: 'Operations Modules',
        description: 'Open the main work areas for administration, customer operations, templates, transactions, and storage.',
        items: CORE_NAV_ITEMS,
    },
    {
        title: 'Communication Templates',
        description: 'Manage message templates by delivery channel and reuse customer-level field mappings.',
        items: COMMUNICATION_TEMPLATE_ITEMS,
    },
];

export default async function DashboardPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.dashboard);
    const formatter = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });

    return (
        <>
            <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
                <div className="flex items-center gap-2 px-4">
                    <SidebarTrigger className="-ml-1" />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem className="hidden md:block">
                                <BreadcrumbLink href="#">
                                    Build Your Application
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator className="hidden md:block" />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Data Fetching</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">


                <section className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                        <h2 className="font-heading text-2xl font-medium text-foreground">Quick access</h2>
                        <p className="max-w-3xl text-sm text-muted-foreground">
                            Jump into core workspace modules and communication template channels.
                        </p>
                    </div>

                    <div className="flex flex-col gap-8">
                        {QUICK_ACTION_SECTIONS.map((section) => (
                            <div key={section.title} className="flex flex-col gap-4">
                                <div className="flex flex-col gap-1">
                                    <h3 className="font-heading text-xl font-medium text-foreground">{section.title}</h3>
                                    <p className="max-w-3xl text-sm text-muted-foreground">{section.description}</p>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                    {section.items.map((item) => (
                                        <Link key={item.href} href={item.href} className="group block h-full">
                                            <Card className="h-full border-border/80 transition group-hover:border-primary/40 group-hover:shadow-sm">
                                                <CardHeader className="gap-4">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex size-11 items-center justify-center rounded-2xl bg-muted text-primary transition-colors group-hover:bg-primary/10">
                                                            <HugeiconsIcon icon={item.icon} size={20} />
                                                        </div>
                                                        <Badge variant="secondary">{item.badgeLabel ?? 'Module'}</Badge>
                                                    </div>
                                                    <div className="flex flex-col gap-2">
                                                        <CardTitle className="text-xl">{item.label}</CardTitle>
                                                        <CardDescription>{item.description}</CardDescription>
                                                    </div>
                                                </CardHeader>
                                            </Card>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <Card className="border-border/80">
                    <CardHeader>
                        <CardTitle>Access summary</CardTitle>
                        <CardDescription>
                            A concise view of the authenticated account behind this dashboard.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <div className="grid gap-4 md:grid-cols-3">
                            <SessionField label="Account email" value={session.user.email} supportingText="Primary sign-in identity" />
                            <SessionField
                                label="Access roles"
                                value={session.roles.join(', ') || 'No roles assigned'}
                                supportingText="Role set applied across workspace modules"
                            />
                            <SessionField
                                label="Session expiry"
                                value={formatter.format(session.expiresAt)}
                                supportingText="Refresh or re-authenticate after expiry"
                            />
                        </div>
                        <Separator />
                        <p className="text-sm text-muted-foreground">
                            This dashboard is intended to be the operational entry point for the platform, with shared header navigation and role-aware summaries surfaced first.
                        </p>
                    </CardContent>
                </Card>
            </div></>
    );
}

type SessionFieldProps = {
    label: string;
    value: string;
    supportingText?: string;
};

function SessionField({ label, value, supportingText }: SessionFieldProps) {
    return (
        <div className="flex flex-col gap-1 rounded-2xl border bg-muted/20 px-4 py-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-sm font-medium text-foreground">{value}</p>
            {supportingText ? <p className="text-sm text-muted-foreground">{supportingText}</p> : null}
        </div>
    );
}
