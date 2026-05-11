'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import { ComponentRegistry } from '../../registry/ComponentRegistry';
import { useEditorStore } from '../../stores/useEditorStore';
import type { EditorLeftPanel } from '../../stores/useEditorStore';

const PANEL_TABS: { id: EditorLeftPanel; label: string }[] = [
    { id: 'components', label: 'Components' },
    { id: 'pages', label: 'Pages' },
    { id: 'globals', label: 'Globals' },
    { id: 'transforms', label: 'Transforms' },
    { id: 'settings', label: 'Settings' },
];

const CATEGORY_LABELS: Record<string, string> = {
    basic: 'BASIC',
    layout: 'LAYOUT',
    data: 'DATA',
    advanced: 'ADVANCED',
};

interface ComponentPaletteProps {
    onDragStart?: (componentType: string) => void;
}

export const ComponentPalette: FC<ComponentPaletteProps> = ({ onDragStart }) => {
    const leftPanel = useEditorStore((s) => s.leftPanel);
    const setLeftPanel = useEditorStore((s) => s.setLeftPanel);

    const allComponents = ComponentRegistry.getAll();
    const categories = ['basic', 'layout', 'data', 'advanced'] as const;

    return (
        <aside className="flex flex-col w-48 border-r border-border bg-background shrink-0 overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-border overflow-x-auto shrink-0">
                {PANEL_TABS.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setLeftPanel(tab.id)}
                        className={cn(
                            'px-3 py-2 text-[10px] font-medium whitespace-nowrap transition-colors',
                            leftPanel === tab.id
                                ? 'text-primary border-b-2 border-primary bg-primary/5'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Components panel */}
            {leftPanel === 'components' && (
                <div className="flex-1 overflow-y-auto py-2">
                    {categories.map((cat) => {
                        const items = allComponents.filter((c) => c.category === cat);
                        if (items.length === 0) return null;
                        return (
                            <div key={cat} className="mb-3">
                                <div className="px-3 py-1 text-[9px] font-semibold tracking-widest text-muted-foreground/60">
                                    {CATEGORY_LABELS[cat]}
                                </div>
                                {items.map((entry) => (
                                    <div
                                        key={entry.type}
                                        draggable
                                        onDragStart={(e) => {
                                            e.dataTransfer.setData('componentType', entry.type);
                                            onDragStart?.(entry.type);
                                        }}
                                        className="flex items-center gap-2.5 px-3 py-1.5 text-xs text-foreground hover:bg-muted cursor-grab active:cursor-grabbing transition-colors"
                                    >
                                        <ComponentIcon type={entry.type} />
                                        <span>{entry.label}</span>
                                    </div>
                                ))}
                            </div>
                        );
                    })}
                </div>
            )}

            {leftPanel === 'pages' && (
                <div className="flex-1 overflow-y-auto p-3">
                    <PagesPanel />
                </div>
            )}

            {leftPanel === 'globals' && (
                <div className="flex-1 overflow-y-auto p-3">
                    <GlobalsPanel />
                </div>
            )}

            {leftPanel === 'transforms' && (
                <div className="flex-1 overflow-y-auto p-3 text-[10px] text-muted-foreground">
                    No transforms configured.
                </div>
            )}

            {leftPanel === 'settings' && (
                <div className="flex-1 overflow-y-auto p-3 text-[10px] text-muted-foreground">
                    Editor settings coming soon.
                </div>
            )}
        </aside>
    );
};

// ─── Inline sub-panels ────────────────────────────────────────────────────────

function PagesPanel() {
    const template = useEditorStore.getState;
    const { useTemplateStore } = require('../../stores/useTemplateStore');
    const pages = useTemplateStore((s: { template: { pages: { id: string; name: string }[] } | null }) => s.template?.pages ?? []);
    const selectedPageId = useEditorStore((s) => s.selectedPageId);
    const selectPage = useEditorStore((s) => s.selectPage);
    const addPage = useTemplateStore((s: { addPage: () => void }) => s.addPage);
    const removePage = useTemplateStore((s: { removePage: (id: string) => void }) => s.removePage);

    return (
        <div className="flex flex-col gap-1">
            {pages.map((page: { id: string; name: string }, idx: number) => (
                <div
                    key={page.id}
                    className={cn(
                        'flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer',
                        selectedPageId === page.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-foreground'
                    )}
                    onClick={() => selectPage(page.id)}
                >
                    <span>{page.name || `Page ${idx + 1}`}</span>
                    {pages.length > 1 && (
                        <button
                            className="text-muted-foreground hover:text-destructive ml-1"
                            onClick={(e) => { e.stopPropagation(); removePage(page.id); }}
                        >
                            ×
                        </button>
                    )}
                </div>
            ))}
            <button
                className="mt-1 text-[10px] text-primary hover:underline text-left"
                onClick={addPage}
            >
                + Add page
            </button>
        </div>
    );
}

function GlobalsPanel() {
    const { useTemplateStore } = require('../../stores/useTemplateStore');
    const globals = useTemplateStore(
        (s: { template: { globalVariables: { key: string; label: string; type: string }[] } | null }) =>
            s.template?.globalVariables ?? []
    );

    return (
        <div className="flex flex-col gap-1">
            {globals.length === 0 && (
                <p className="text-[10px] text-muted-foreground">No global variables defined.</p>
            )}
            {globals.map((v: { key: string; label: string; type: string }) => (
                <div key={v.key} className="text-[10px] text-foreground flex justify-between">
                    <span className="font-mono text-primary">{v.key}</span>
                    <span className="text-muted-foreground">{v.type}</span>
                </div>
            ))}
        </div>
    );
}

// ─── Icon stub ────────────────────────────────────────────────────────────────

function ComponentIcon({ type }: { type: string }) {
    const icons: Record<string, string> = {
        text: 'T',
        image: '🖼',
        table: '⊞',
        divider: '─',
        spacer: '↕',
        section: '▣',
        row: '⊟',
        column: '⊡',
        grid: '⊞',
        field: '⊙',
        summary: '≡',
    };
    return (
        <span className="w-4 h-4 flex items-center justify-center text-[10px] text-muted-foreground shrink-0">
            {icons[type] ?? '?'}
        </span>
    );
}
