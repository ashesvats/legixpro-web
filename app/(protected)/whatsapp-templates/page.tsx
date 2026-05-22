import Link from 'next/link';
import { WhatsAppTemplateLibraryClient } from '@/components/whatsapp-templates/WhatsAppTemplateLibraryClient';
import { AppHeader } from '@/components/shared/AppHeader';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { listWhatsAppTemplates } from '@/lib/whatsapp-templates/library';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

export default async function WhatsAppTemplatesPage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);
    const templates = listWhatsAppTemplates();

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <div className="min-h-0 flex-1 border-b bg-background/95 px-4 py-1 backdrop-blur supports-backdrop-filter:bg-background/80">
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
                                <BreadcrumbPage>WhatsApp Templates</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WhatsAppTemplateLibraryClient templates={templates} />
            </main>
        </div>
    );
}
