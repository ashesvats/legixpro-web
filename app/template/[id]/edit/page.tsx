import { notFound } from "next/navigation";
import { getTemplateForEditor } from "@/app/actions/template_actions";
import { TemplateEditor } from "@/components/template/editor";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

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

    return (
        <div className="min-h-screen bg-background">
            <div className="h-screen min-h-175">
                <TemplateEditor
                    session={session}
                    templateId={response.data.id}
                    templateName={response.data.name}
                    templateLabels={response.data.labels}
                    initialSource={response.data.source}
                    initialDataSource={response.data.dataSource}
                    initialStatus={response.data.status}
                    initialVersion={response.data.version}
                    revisionQuery={query.v}
                />
            </div>
        </div>
    );
}
