'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    FolderFileStorageIcon,
    LegalDocument01Icon,
    Settings01Icon,
    TransactionIcon,
    UserGroupIcon,
    UserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type SidebarNavItem = {
    href: string;
    label: string;
    icon: typeof Settings01Icon;
};

const PRIMARY_NAV_ITEMS: SidebarNavItem[] = [
    { href: '/dashboard', label: 'Dashboard', icon: Settings01Icon },
    { href: '/customers', label: 'Customers', icon: UserGroupIcon },
    { href: '/users', label: 'Users', icon: UserMultiple02Icon },
    { href: '/statement-template', label: 'Statement templates', icon: LegalDocument01Icon },
    { href: '/transactions', label: 'Transactions', icon: TransactionIcon },
    { href: '/files', label: 'Files', icon: FolderFileStorageIcon },
];

const CHANNEL_NAV_ITEMS: SidebarNavItem[] = [
    { href: '/email-templates', label: 'Email templates', icon: LegalDocument01Icon },
    { href: '/whatsapp-templates', label: 'WhatsApp templates', icon: TransactionIcon },
    { href: '/sms-templates', label: 'SMS templates', icon: TransactionIcon },
];

function isActivePath(pathname: string, href: string): boolean {
    if (href === '/dashboard') {
        return pathname === href;
    }

    return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarSection({ items, pathname }: { items: SidebarNavItem[]; pathname: string }) {
    return (
        <div className="flex flex-col gap-1">
            {items.map((item) => {
                const active = isActivePath(pathname, item.href);

                return (
                    <Button
                        key={item.href}
                        asChild
                        variant={active ? 'secondary' : 'ghost'}
                        className={cn('h-10 w-full justify-start gap-2 px-3 text-sm', active && 'font-medium text-primary')}
                    >
                        <Link href={item.href}>
                            <HugeiconsIcon icon={item.icon} size={16} />
                            <span>{item.label}</span>
                        </Link>
                    </Button>
                );
            })}
        </div>
    );
}

export function ProtectedSidebarNav() {
    const pathname = usePathname();

    return (
        <>
            <SidebarSection items={PRIMARY_NAV_ITEMS} pathname={pathname} />
            <div className="mt-6">
                <p className="px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Channels</p>
                <div className="mt-2">
                    <SidebarSection items={CHANNEL_NAV_ITEMS} pathname={pathname} />
                </div>
            </div>
        </>
    );
}