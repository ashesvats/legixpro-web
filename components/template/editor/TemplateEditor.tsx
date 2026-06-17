import { TemplateWorkbench } from "./TemplateWorkbench";
import type { TemplateWorkbenchProps } from "./TemplateWorkbench";

export type TemplateEditorProps = TemplateWorkbenchProps;

export default async function TemplateEditor(props: TemplateEditorProps) {
    return <TemplateWorkbench {...props} />;
}
