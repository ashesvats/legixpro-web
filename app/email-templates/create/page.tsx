import Link from 'next/link';
import { EmailTemplateCreateClient } from '@/components/email-templates/EmailTemplateCreateClient';
import { AppHeader } from '@/components/shared/AppHeader';
import { prisma } from '@/lib/prisma';
import { buildDefaultEmailTemplateCustomerData, renderEmailTemplateSource } from '@/lib/email-templates/render';
import {
    DEFAULT_EMAIL_TEMPLATE_MJML,
    DEFAULT_EMAIL_TEMPLATE_SUBJECT,
    EMAIL_TEMPLATE_VARIABLES,
} from '@/lib/email-templates/variables';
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

async function getInitialSampleCustomer() {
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
        return buildDefaultEmailTemplateCustomerData();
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
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt,
        metadata: customer.metadata && typeof customer.metadata === 'object' && !Array.isArray(customer.metadata)
            ? customer.metadata as Record<string, unknown>
            : {},
        labels: customer.labels.map((entry) => entry.label.name),
    };
}

export default async function CreateEmailTemplatePage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.emailTemplates);
    const sampleCustomer = await getInitialSampleCustomer();
    const initialPreview = await renderEmailTemplateSource({
        subject: DEFAULT_EMAIL_TEMPLATE_SUBJECT,
        mjml: DEFAULT_EMAIL_TEMPLATE_MJML,
        customerData: sampleCustomer,
    });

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
                <EmailTemplateCreateClient
                    initialName=""
                    initialSubject={DEFAULT_EMAIL_TEMPLATE_SUBJECT}
                    initialMjml={DEFAULT_EMAIL_TEMPLATE_MJML}
                    initialSampleCustomerJson={JSON.stringify(sampleCustomer, null, 2)}
                    initialPreview={initialPreview}
                    variables={EMAIL_TEMPLATE_VARIABLES}
                />
            </main>
        </div>
    );
}