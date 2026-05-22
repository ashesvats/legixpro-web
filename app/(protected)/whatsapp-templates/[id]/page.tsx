import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppHeader } from '@/components/shared/AppHeader';
import { WhatsAppTemplateViewClient } from '@/components/whatsapp-templates/WhatsAppTemplateViewClient';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { getWhatsAppTemplateById } from '@/lib/whatsapp-templates/library';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

type ViewWhatsAppTemplatePageProps = {
    params: Promise<{ id: string }>;
};

export default async function ViewWhatsAppTemplatePage({ params }: ViewWhatsAppTemplatePageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);
    const { id } = await params;
    const template = getWhatsAppTemplateById(id);

    if (!template) {
        notFound();
    }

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
                                <BreadcrumbLink asChild>
                                    <Link href="/whatsapp-templates">WhatsApp Templates</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>View</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WhatsAppTemplateViewClient template={template} />
            </main>
        </div>
    );
}