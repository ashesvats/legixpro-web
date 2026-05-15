
import { AppHeader } from "@/components/shared/AppHeader";
import { TemplateWorkbench } from "./TemplateWorkbench";
import type { TemplateWorkbenchProps } from "./TemplateWorkbench";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

export type TemplateEditorProps = TemplateWorkbenchProps;

export default async function TemplateEditor(props: TemplateEditorProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.files);

    return <>
        <AppHeader session={session} />
        <TemplateWorkbench {...props} />
    </>;
}
