import Link from 'next/link';
import { EmailTemplateCreateDialog } from '@/components/email-templates/EmailTemplateCreateDialog';
import { AppHeader } from '@/components/shared/AppHeader';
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
import { Button } from '@/components/ui/button';

export default async function CreateEmailTemplatePage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);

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
                                    <Link href="/email-templates">Email Templates</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Create</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-3xl font-medium text-foreground">Create Email Template</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">Name the template first, then continue in the dedicated editor.</p>
                </div>
                <EmailTemplateCreateDialog defaultOpen trigger={<Button type="button">Create Email Template</Button>} />
            </main>
        </div>
    );
}
