import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSmsTemplateForEditor } from '@/app/actions/sms_template_actions';
import { AppHeader } from '@/components/shared/AppHeader';
import { SmsTemplateEditorClient } from '@/components/sms-templates/SmsTemplateEditorClient';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

type EditSmsTemplatePageProps = {
    params: Promise<{ id: string }>;
};

export default async function EditSmsTemplatePage({ params }: EditSmsTemplatePageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.smsTemplates);
    const { id } = await params;
    const templateResponse = await getSmsTemplateForEditor({ templateId: id });

    if (!templateResponse.success) {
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
                                    <Link href="/sms-templates">SMS Templates</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Edit</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <SmsTemplateEditorClient
                    templateId={templateResponse.data.id}
                    initialName={templateResponse.data.name}
                    initialBody={templateResponse.data.body}
                    initialTemplateVariables={templateResponse.data.templateVariables}
                />
            </main>
        </div>
    );
}