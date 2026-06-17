import { notFound } from "next/navigation";
import { getTemplateForEditor } from "@/app/actions/template_actions";
import { listCustomerFilters } from "@/app/actions/customer_actions";
import { listEmailTemplates } from "@/app/actions/email_template_actions";
import { listSmsTemplates } from "@/app/actions/sms_template_actions";
import { listTransactionFilters } from "@/app/actions/transactions_actions";
import { TemplateEditor } from "@/components/template/editor";
import type { StatementTemplateEditorCatalogs } from "@/components/template/editor/template-workbench.types";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";
import { listWhatsAppTemplates } from "@/lib/whatsapp-templates/library";

type TemplateEditorPageProps = {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ v?: string }>;
};

export default async function TemplateEditorPage({ params, searchParams }: TemplateEditorPageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.template);
    const { id } = await params;
    const query = await searchParams;

    const response = await getTemplateForEditor({ templateId: id });
    if (!response.success) {
        notFound();
    }

    const [customerFilters, transactionFilters, emailTemplates, smsTemplates] = await Promise.all([
        listCustomerFilters().catch(() => []),
        listTransactionFilters().catch(() => []),
        listEmailTemplates().catch(() => []),
        listSmsTemplates().catch(() => []),
    ]);

    const catalogs: StatementTemplateEditorCatalogs = {
        customerFilters: customerFilters.map((filter) => ({
            id: filter.id,
            name: filter.name,
            description: filter.description,
            countLabel: `${filter.customerCount} customers`,
            summary: filter.summary,
        })),
        transactionFilters: transactionFilters.map((filter) => ({
            id: filter.id,
            name: filter.name,
            description: filter.description,
            countLabel: `${filter.transactionCount} transactions`,
            summary: filter.summary,
        })),
        emailTemplates: emailTemplates.map((template) => ({
            id: template.id,
            name: template.name,
            description: template.subject,
        })),
        smsTemplates: smsTemplates.map((template) => ({
            id: template.id,
            name: template.name,
            description: template.bodyPreview,
        })),
        whatsappTemplates: listWhatsAppTemplates().map((template) => ({
            id: template.id,
            name: template.name,
            description: template.description,
        })),
    };

    return (
        <div className="min-h-screen bg-background">
            <div className="h-screen min-h-175">
                <TemplateEditor
                    session={session}
                    templateId={response.data.id}
                    templateName={response.data.name}
                    templateLabels={response.data.labels}
                    initialDefinition={response.data.definition}
                    initialStatus={response.data.status}
                    initialVersion={response.data.version}
                    revisionQuery={query.v}
                    catalogs={catalogs}
                />
            </div>
        </div>
    );
}
