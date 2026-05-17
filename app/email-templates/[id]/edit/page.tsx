import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEmailTemplateForEditor } from '@/app/actions/email_template_actions';
import { EmailTemplateCreateClient } from '@/components/email-templates/EmailTemplateCreateClient';
import type { EmailTemplatePreviewCustomer } from '@/components/email-templates/email-template-create.types';
import { AppHeader } from '@/components/shared/AppHeader';
import { prisma } from '@/lib/prisma';
import { buildDefaultEmailTemplateCustomerData } from '@/lib/email-templates/render';
import { EMAIL_TEMPLATE_VARIABLES } from '@/lib/email-templates/variables';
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

type EditEmailTemplatePageProps = {
    params: Promise<{ id: string }>;
};

async function getInitialSampleCustomer(): Promise<EmailTemplatePreviewCustomer> {
    const customer = await prisma.customer.findFirst({
        select: {
            id: true,
            uid: true,
            firstName: true,
            lastName: true,
            fullName: true,
            mobile: true,
            whatsapp: true,
            email: true,
            whatsappOpted: true,
            mobileOpted: true,
            emailOpted: true,
            deliveryOpted: true,
            source: true,
            createdAt: true,
            updatedAt: true,
            metadata: true,
            labels: {
                select: {
                    label: {
                        select: {
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: [{ updatedAt: 'desc' }],
    });

    if (!customer) {
        return buildDefaultEmailTemplateCustomerData() as EmailTemplatePreviewCustomer;
    }

    return {
        id: customer.id,
        uid: customer.uid,
        firstName: customer.firstName,
        lastName: customer.lastName,
        fullName: customer.fullName,
        mobile: customer.mobile,
        whatsapp: customer.whatsapp,
        email: customer.email,
        whatsappOpted: customer.whatsappOpted,
        mobileOpted: customer.mobileOpted,
        emailOpted: customer.emailOpted,
        deliveryOpted: customer.deliveryOpted,
        source: customer.source,
        createdAt: customer.createdAt.toISOString(),
        updatedAt: customer.updatedAt.toISOString(),
        metadata: customer.metadata && typeof customer.metadata === 'object' && !Array.isArray(customer.metadata)
            ? customer.metadata as Record<string, unknown>
            : {},
        labels: customer.labels.map((entry) => entry.label.name),
    };
}

export default async function EditEmailTemplatePage({ params }: EditEmailTemplatePageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);
    const { id } = await params;
    const [templateResponse, sampleCustomer] = await Promise.all([
        getEmailTemplateForEditor({ templateId: id }),
        getInitialSampleCustomer(),
    ]);

    if (!templateResponse.success) {
        notFound();
    }

    const template = templateResponse.data;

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
                                <BreadcrumbPage>Edit</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </div>

            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <EmailTemplateCreateClient
                    templateId={template.id}
                    initialName={template.name}
                    initialSubject={template.subject}
                    initialMjml={template.mjml}
                    initialTemplateVariables={template.templateVariables}
                    initialCustomer={sampleCustomer}
                    initialPreview={template.preview}
                    variables={EMAIL_TEMPLATE_VARIABLES}
                />
            </main>
        </div>
    );
}
