"use client";

import { TemplateWorkbench } from "./TemplateWorkbench";
import type { TemplateWorkbenchProps } from "./TemplateWorkbench";

export type TemplateEditorProps = TemplateWorkbenchProps;

export default function TemplateEditor(props: TemplateEditorProps) {
    return <TemplateWorkbench {...props} />;
}
