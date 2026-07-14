import { WhatsAppTemplateLibraryClient } from '@/components/whatsapp-templates/WhatsAppTemplateLibraryClient';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { listWhatsAppTemplates } from '@/lib/whatsapp-templates/library';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';

export default async function WhatsAppTemplatesPage() {
    await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);
    const templates = listWhatsAppTemplates();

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
                                <BreadcrumbPage className="line-clamp-1">WhatsApp Templates</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WhatsAppTemplateLibraryClient templates={templates} />
            </main>
        </div>
    );
}
