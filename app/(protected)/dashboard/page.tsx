import Link from 'next/link'

import { requireAccessPolicy } from '@/lib/auth'
import { ACCESS_POLICIES } from '@/lib/rbac/policies'
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
    UserMultiple02Icon,
    UserGroupIcon,
    LegalDocument01Icon,
    TransactionIcon,
    FolderFileStorageIcon,
    Settings01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
} from '@/components/ui/breadcrumb'
import { SidebarTrigger } from '@/components/ui/sidebar'

type NavItem = {
    href: string
    label: string
    description: string
    icon: typeof UserMultiple02Icon
    badgeLabel?: string
}

type QuickActionSection = {
    title: string
    description: string
    items: NavItem[]
}

const CORE_NAV_ITEMS: NavItem[] = [
    {
        href: '/settings',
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
]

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
]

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
]

export default async function DashboardPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.dashboard)
    const formatter = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    })

    return (
        <>
            <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 backdrop-blur">
                <div className="flex flex-1 items-center gap-2 px-3">
                    <SidebarTrigger />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbPage className="line-clamp-1">
                                    Dashboard
                                </BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <section className="mx-auto flex w-full max-w-7xl flex-col gap-2">
                    <p className="text-sm font-medium text-primary">LedgixPro workspace</p>
                    <h1 className="font-heading text-3xl font-medium tracking-tight text-foreground">
                        Operations dashboard
                    </h1>
                    <p className="max-w-2xl text-sm text-muted-foreground">
                        Open the tools you use to manage customers, statements, transactions, files, and communications.
                    </p>
                </section>

                <section className="mx-auto grid w-full max-w-7xl gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <Card className="border-border/70 bg-muted/30">
                        <CardHeader>
                            <CardTitle>Quick access</CardTitle>
                            <CardDescription>
                                Jump directly into the platform modules and communication channels.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-3 sm:grid-cols-2">
                            {QUICK_ACTION_SECTIONS.flatMap((section) => section.items).map((item) => (
                                <Link
                                    key={item.href + item.label}
                                    href={item.href}
                                    className="group flex items-center gap-3 rounded-xl border bg-background px-4 py-3 transition-colors hover:border-primary/40 hover:bg-primary/3"
                                >
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-primary/10">
                                        <HugeiconsIcon icon={item.icon} size={19} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium text-foreground">
                                            {item.label}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {item.description}
                                        </span>
                                    </span>
                                </Link>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Account</CardTitle>
                            <CardDescription>Authenticated workspace access.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <SessionField label="Account email" value={session.user.email} />
                            <SessionField
                                label="Access roles"
                                value={session.roles.join(', ') || 'No roles assigned'}
                            />
                            <SessionField
                                label="Session expiry"
                                value={formatter.format(session.expiresAt)}
                            />
                        </CardContent>
                    </Card>
                </section>

                <section className="mx-auto grid w-full max-w-7xl gap-4 md:grid-cols-2">
                    {QUICK_ACTION_SECTIONS.map((section) => (
                        <Card key={section.title}>
                            <CardHeader>
                                <CardTitle className="text-base">{section.title}</CardTitle>
                                <CardDescription>{section.description}</CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-2">
                                {section.items.slice(0, 3).map((item) => (
                                    <Link
                                        key={item.href + item.label}
                                        href={item.href}
                                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted"
                                    >
                                        <span>{item.label}</span>
                                        <span className="text-xs text-muted-foreground">Open</span>
                                    </Link>
                                ))}
                            </CardContent>
                        </Card>
                    ))}
                </section>
            </main>
        </>
    )
}

type SessionFieldProps = {
    label: string
    value: string
}

function SessionField({ label, value }: SessionFieldProps) {
    return (
        <div className="flex flex-col gap-1 rounded-xl border bg-muted/20 px-3 py-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="wrap-break-word text-sm font-medium text-foreground">{value}</p>
        </div>
    )
}
