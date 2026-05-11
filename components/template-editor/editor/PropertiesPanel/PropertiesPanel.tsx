'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEditorStore } from '../../stores/useEditorStore';
import { useTemplateStore } from '../../stores/useTemplateStore';
import type { EditorRightTab } from '../../stores/useEditorStore';
import type { TemplateComponent, TextProps, FieldProps } from '../../schemas/component.schema';

const RIGHT_TABS: { id: EditorRightTab; label: string }[] = [
    { id: 'properties', label: 'Properties' },
    { id: 'style', label: 'Style' },
    { id: 'visibility', label: 'Visibility' },
    { id: 'advanced', label: 'Advanced' },
];

export const PropertiesPanel: FC = () => {
    const rightTab = useEditorStore((s) => s.rightTab);
    const setRightTab = useEditorStore((s) => s.setRightTab);
    const selectedId = useEditorStore((s) => s.selectedComponentId);
    const selectedPageId = useEditorStore((s) => s.selectedPageId);
    const template = useTemplateStore((s) => s.template);
    const updateComponent = useTemplateStore((s) => s.updateComponent);

    // Find selected component
    let selectedComponent: TemplateComponent | null = null;
    if (selectedId && template && selectedPageId) {
        const page = template.pages.find((p) => p.id === selectedPageId)
            ?? template.pages[0];
        if (page) {
            selectedComponent = findComponent(page.components, selectedId);
        }
    }

    const activePageId = selectedPageId ?? template?.pages[0]?.id ?? '';

    const handlePropUpdate = (updates: Partial<TemplateComponent>) => {
        if (!selectedId || !activePageId) return;
        updateComponent(activePageId, selectedId, updates);
    };

    return (
        <aside className="flex flex-col w-60 border-l border-border shrink-0 overflow-hidden">
            <div className="border-b border-border shrink-0 p-2">
                <Tabs
                    value={rightTab}
                    onValueChange={(v) => setRightTab(v as EditorRightTab)}
                    className="w-full"
                >
                    <TabsList className="grid grid-cols-4 w-full h-8">
                        {RIGHT_TABS.map((tab) => (
                            <TabsTrigger key={tab.id} value={tab.id} className="text-[10px] px-1">
                                {tab.label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </Tabs>
            </div>

            <div className="flex-1 overflow-y-auto">
                {!selectedComponent ? (
                    <EmptyState />
                ) : (
                    <>
                        {rightTab === 'properties' && (
                            <ContentProperties
                                component={selectedComponent}
                                onUpdate={handlePropUpdate}
                                template={template}
                            />
                        )}
                        {rightTab === 'style' && (
                            <StyleProperties
                                component={selectedComponent}
                                onUpdate={handlePropUpdate}
                            />
                        )}
                        {rightTab === 'visibility' && (
                            <VisibilityProperties
                                component={selectedComponent}
                                onUpdate={handlePropUpdate}
                            />
                        )}
                        {rightTab === 'advanced' && (
                            <AdvancedProperties
                                component={selectedComponent}
                                onUpdate={handlePropUpdate}
                            />
                        )}
                    </>
                )}
            </div>
        </aside>
    );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findComponent(
    components: TemplateComponent[],
    id: string
): TemplateComponent | null {
    for (const c of components) {
        if (c.id === id) return c;
        if (c.children) {
            const found = findComponent(c.children, id);
            if (found) return found;
        }
    }
    return null;
}

// ─── Sub-panels ───────────────────────────────────────────────────────────────

function EmptyState() {
    return (
        <Card className="m-3">
            <CardContent className="p-4 text-xs text-muted-foreground text-center">
                Select a component on the canvas to edit its properties.
            </CardContent>
        </Card>
    );
}

interface PanelProps {
    component: TemplateComponent;
    onUpdate: (updates: Partial<TemplateComponent>) => void;
    template?: ReturnType<typeof useTemplateStore.getState>['template'];
}

function SectionHeader({ title }: { title: string }) {
    return (
        <CardHeader className="px-3 py-2 border-b border-border rounded-none">
            <CardTitle className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {title}
            </CardTitle>
        </CardHeader>
    );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="px-3 py-2 flex flex-col gap-1">
            <Label className="text-[10px] text-muted-foreground">{label}</Label>
            {children}
        </div>
    );
}

function TextInput({
    value,
    onChange,
    placeholder,
    className,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    className?: string;
}) {
    return (
        <Input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={cn('h-7 text-xs', className)}
        />
    );
}

function SelectField({
    value,
    onChange,
    options,
}: {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
}) {
    const EMPTY_VALUE = '__none__';
    const normalizedValue = value === '' ? EMPTY_VALUE : value;

    return (
        <Select
            value={normalizedValue}
            onValueChange={(nextValue) => onChange(nextValue === EMPTY_VALUE ? '' : nextValue)}
        >
            <SelectTrigger className="h-7 text-xs w-full">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {options.map((opt) => (
                    <SelectItem
                        key={opt.value || EMPTY_VALUE}
                        value={opt.value === '' ? EMPTY_VALUE : opt.value}
                        className="text-xs"
                    >
                        {opt.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// ─── Content Properties ───────────────────────────────────────────────────────

function ContentProperties({ component, onUpdate, template }: PanelProps) {
    const props = component.props as Record<string, unknown>;
    const globalVars = template?.globalVariables ?? [];

    const updateProps = (updates: Record<string, unknown>) => {
        onUpdate({ props: { ...props, ...updates } as TemplateComponent['props'] });
    };

    return (
        <Card className="m-3">
            <SectionHeader title="Content" />
            <CardContent className="p-0 pb-2">
                <FieldRow label="Component Type">
                    <span className="text-xs font-mono text-primary">{component.type}</span>
                </FieldRow>

                {(component.type === 'text') && (
                    <FieldRow label="Content">
                        <Textarea
                            value={String(props.content ?? '')}
                            onChange={(e) => updateProps({ content: e.target.value })}
                            rows={3}
                            className="text-xs resize-none"
                        />
                    </FieldRow>
                )}

                {(component.type === 'field') && (
                    <>
                        <FieldRow label="Label">
                            <TextInput
                                value={String(props.label ?? '')}
                                onChange={(v) => updateProps({ label: v })}
                                placeholder="e.g. Account Number"
                            />
                        </FieldRow>
                        <FieldRow label="Field Key">
                            <TextInput
                                value={String(props.fieldKey ?? '')}
                                onChange={(v) => updateProps({ fieldKey: v })}
                                placeholder="e.g. account_number"
                            />
                        </FieldRow>
                    </>
                )}

                {(component.type === 'section') && (
                    <FieldRow label="Section Label">
                        <TextInput
                            value={String(props.label ?? '')}
                            onChange={(v) => updateProps({ label: v })}
                            placeholder="e.g. CUSTOMER INFORMATION"
                        />
                    </FieldRow>
                )}

                <SectionHeader title="Transform (Optional)" />
                <FieldRow label="Transform Function">
                    <SelectField
                        value={component.transformId ?? ''}
                        onChange={(v) => onUpdate({ transformId: v || undefined })}
                        options={[
                            { value: '', label: 'None' },
                            ...(template?.transforms ?? []).map((t) => ({ value: t.id, label: t.name })),
                        ]}
                    />
                </FieldRow>

                {globalVars.length > 0 && (
                    <>
                        <SectionHeader title="Global Variable" />
                        <FieldRow label="Connect to Global Variable">
                            <SelectField
                                value={String(props.globalKey ?? '')}
                                onChange={(v) => updateProps({ globalKey: v || undefined })}
                                options={[
                                    { value: '', label: 'None' },
                                    ...globalVars.map((v) => ({ value: v.key, label: v.label })),
                                ]}
                            />
                        </FieldRow>
                    </>
                )}
            </CardContent>
        </Card>
    );
}

// ─── Style Properties ─────────────────────────────────────────────────────────

function StyleProperties({ component, onUpdate }: PanelProps) {
    const props = component.props as TextProps & FieldProps;
    const updateProps = (updates: Record<string, unknown>) => {
        onUpdate({ props: { ...props, ...updates } as TemplateComponent['props'] });
    };

    return (
        <Card className="m-3">
            <SectionHeader title="Typography" />
            <CardContent className="p-0 pb-2">
                <FieldRow label="Font Size">
                    <TextInput
                        value={String(props.fontSize ?? '')}
                        onChange={(v) => updateProps({ fontSize: v })}
                        placeholder="e.g. 14px or 1rem"
                    />
                </FieldRow>
                <FieldRow label="Font Weight">
                    <SelectField
                        value={String(props.fontWeight ?? 'normal')}
                        onChange={(v) => updateProps({ fontWeight: v })}
                        options={[
                            { value: 'normal', label: 'Normal' },
                            { value: 'medium', label: 'Medium' },
                            { value: 'semibold', label: 'Semibold' },
                            { value: 'bold', label: 'Bold' },
                        ]}
                    />
                </FieldRow>
                <FieldRow label="Color">
                    <div className="flex items-center gap-1.5">
                        <input
                            type="color"
                            value={String(props.color ?? '#000000')}
                            onChange={(e) => updateProps({ color: e.target.value })}
                            className="h-7 w-10 rounded border border-border cursor-pointer"
                        />
                        <TextInput
                            value={String(props.color ?? '')}
                            onChange={(v) => updateProps({ color: v })}
                            placeholder="#000000"
                            className="flex-1"
                        />
                    </div>
                </FieldRow>

                <SectionHeader title="Alignment" />
                <FieldRow label="Text Align">
                    <div className="grid grid-cols-4 gap-1">
                        {(['left', 'center', 'right', 'justify'] as const).map((align) => (
                            <Button
                                key={align}
                                type="button"
                                size="xs"
                                variant={props.align === align ? 'default' : 'outline'}
                                onClick={() => updateProps({ align })}
                                className="h-7 text-[10px]"
                            >
                                {align}
                            </Button>
                        ))}
                    </div>
                </FieldRow>

                <SectionHeader title="Style Tokens" />
                <FieldRow label="Applied Tokens">
                    <div className="flex flex-wrap gap-1">
                        {component.styles.length === 0 && (
                            <span className="text-[10px] text-muted-foreground">None</span>
                        )}
                        {component.styles.map((token, i) => (
                            <span key={i} className="text-[9px] bg-muted px-1.5 py-0.5 rounded font-mono">
                                {token}
                            </span>
                        ))}
                    </div>
                </FieldRow>
            </CardContent>
        </Card>
    );
}

// ─── Visibility Properties ────────────────────────────────────────────────────

function VisibilityProperties({ component, onUpdate }: PanelProps) {
    const rule = component.visibilityRule;

    const addCondition = () => {
        onUpdate({
            visibilityRule: {
                logic: rule?.logic ?? 'and',
                conditions: [
                    ...(rule?.conditions ?? []),
                    { field: '', operator: 'equals', value: '' },
                ],
            },
        });
    };

    const removeCondition = (idx: number) => {
        const conditions = [...(rule?.conditions ?? [])];
        conditions.splice(idx, 1);
        onUpdate({ visibilityRule: { logic: rule?.logic ?? 'and', conditions } });
    };

    const updateCondition = (idx: number, updates: Record<string, unknown>) => {
        const conditions = [...(rule?.conditions ?? [])];
        conditions[idx] = { ...conditions[idx], ...updates };
        onUpdate({ visibilityRule: { logic: rule?.logic ?? 'and', conditions } });
    };

    return (
        <Card className="m-3">
            <SectionHeader title="Visibility Rules" />
            <CardContent className="px-3 py-2">
                {(!rule || rule.conditions.length === 0) && (
                    <p className="text-[10px] text-muted-foreground mb-2">
                        Always visible. Add a condition to control visibility.
                    </p>
                )}

                {rule && rule.conditions.length > 1 && (
                    <FieldRow label="Logic">
                        <SelectField
                            value={rule.logic}
                            onChange={(v) => onUpdate({ visibilityRule: { ...rule, logic: v as 'and' | 'or' } })}
                            options={[
                                { value: 'and', label: 'All conditions (AND)' },
                                { value: 'or', label: 'Any condition (OR)' },
                            ]}
                        />
                    </FieldRow>
                )}

                {rule?.conditions.map((cond, idx) => (
                    <Card key={idx} className="mb-2 bg-muted/20">
                        <CardContent className="p-2 text-[10px]">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-muted-foreground">Condition {idx + 1}</span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    className="h-6 text-destructive"
                                    onClick={() => removeCondition(idx)}
                                >
                                    Remove
                                </Button>
                            </div>
                            <TextInput
                                value={cond.field}
                                onChange={(v) => updateCondition(idx, { field: v })}
                                placeholder="Field key"
                                className="mb-1"
                            />
                            <SelectField
                                value={cond.operator}
                                onChange={(v) => updateCondition(idx, { operator: v })}
                                options={[
                                    { value: 'equals', label: 'equals' },
                                    { value: 'not_equals', label: 'not equals' },
                                    { value: 'contains', label: 'contains' },
                                    { value: 'not_contains', label: 'not contains' },
                                    { value: 'is_empty', label: 'is empty' },
                                    { value: 'is_not_empty', label: 'is not empty' },
                                    { value: 'greater_than', label: 'greater than' },
                                    { value: 'less_than', label: 'less than' },
                                ]}
                            />
                            {!['is_empty', 'is_not_empty'].includes(cond.operator) && (
                                <TextInput
                                    value={String(cond.value ?? '')}
                                    onChange={(v) => updateCondition(idx, { value: v })}
                                    placeholder="Value"
                                    className="mt-1"
                                />
                            )}
                        </CardContent>
                    </Card>
                ))}

                <Button type="button" variant="ghost" size="xs" onClick={addCondition}>
                    + Add condition
                </Button>
            </CardContent>
        </Card>
    );
}

// ─── Advanced Properties ──────────────────────────────────────────────────────

function AdvancedProperties({ component, onUpdate }: PanelProps) {
    const props = component.props as Record<string, unknown>;

    return (
        <Card className="m-3">
            <SectionHeader title="Advanced" />
            <CardContent className="p-0 pb-2">
                <FieldRow label="Component ID">
                    <span className="text-[10px] font-mono text-muted-foreground">{component.id}</span>
                </FieldRow>
                <FieldRow label="Component Type">
                    <span className="text-[10px] font-mono text-primary">{component.type}</span>
                </FieldRow>
                <FieldRow label="Render Order">
                    <span className="text-[10px] font-mono">{component.order}</span>
                </FieldRow>

                <SectionHeader title="Raw Props (JSON)" />
                <div className="px-3 py-2">
                    <pre className="text-[9px] bg-muted/50 rounded p-2 overflow-auto max-h-40 text-foreground/70">
                        {JSON.stringify(props, null, 2)}
                    </pre>
                </div>
            </CardContent>
        </Card>
    );
}
