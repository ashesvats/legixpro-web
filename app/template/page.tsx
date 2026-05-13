import { AppHeader } from "@/components/shared/AppHeader";
import { TemplateListClient } from "@/components/template/TemplateListClient";
import { listTemplates } from "@/app/actions/template_actions";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

export default async function TemplatePage() {
  const session = await requireAccessPolicy(ACCESS_POLICIES.pages.template);
  const templates = await listTemplates();

  return (
    <div className="min-h-screen bg-background">
      <AppHeader session={session} />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
        <TemplateListClient templates={templates} />
      </div>
    </div>
  );
}
