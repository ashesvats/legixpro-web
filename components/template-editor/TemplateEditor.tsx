'use client';

import { type FC, useEffect } from 'react';
import { EditorLayout } from './editor/EditorLayout/EditorLayout';
import { useTemplateStore } from './stores/useTemplateStore';
import { useEditorStore } from './stores/useEditorStore';
import { usePersistence } from './hooks/usePersistence';
import { registerAllComponents } from './registry/registerComponents';
import type { Template } from './schemas/template.schema';

// Register all canvas components once (safe to call multiple times — registry uses a Map)
registerAllComponents();

interface TemplateEditorProps {
    /** Optionally seed the editor with an existing template */
    initialTemplate?: Template;
    /** Optional runtime data to inject into the renderer */
    data?: Record<string, unknown>;
    /** Called when user clicks Save */
    onSave?: (template: Template) => void;
    /** Called when user clicks Preview */
    onPreview?: (template: Template) => void;
}

export const TemplateEditor: FC<TemplateEditorProps> = ({
    initialTemplate,
    data,
    onSave,
    onPreview,
}) => {
    const { initTemplate, createTemplate, template, saveVersion } = useTemplateStore();
    const selectPage = useEditorStore((s) => s.selectPage);

    // Persistence hook (loads from localStorage if no initialTemplate given)
    usePersistence();

    // Seed with provided template or create a new one
    useEffect(() => {
        if (template) return; // already loaded (from localStorage or previous mount)
        if (initialTemplate) {
            initTemplate(initialTemplate);
        } else {
            createTemplate('Untitled Template', 'Bank statement template');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Auto-select first page when template loads
    useEffect(() => {
        if (!template) return;
        const currentPageId = useEditorStore.getState().selectedPageId;
        if (!currentPageId && template.pages.length > 0) {
            selectPage(template.pages[0].id);
        }
    }, [template, selectPage]);

    const handleSave = () => {
        if (!template) return;
        saveVersion();
        onSave?.(template);
    };

    const handlePreview = () => {
        if (!template) return;
        onPreview?.(template);
    };

    return (
        <EditorLayout
            onSave={handleSave}
            onPreview={handlePreview}
            data={data}
        />
    );
};
