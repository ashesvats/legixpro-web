import { sampleData } from "@/components/template/editor/samples";
import { StatementTemplateCreateClient } from "@/components/template/StatementTemplateCreateClient";
import { AppHeader } from "@/components/shared/AppHeader";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

export default async function CreateStatementTemplatePage() {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.template);

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <StatementTemplateCreateClient initialDataSource={JSON.stringify(sampleData, null, 2)} />
            </main>
        </div>
    );
}