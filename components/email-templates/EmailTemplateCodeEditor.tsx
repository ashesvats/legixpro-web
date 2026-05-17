'use client';

import { useRef } from 'react';
import type { EmailTemplateVariableDefinition } from '@/lib/email-templates/variables';
import type { EmailTemplateTemplateVariableDraft } from '@/components/email-templates/email-template-create.types';
import { useEmailTemplateCreateStore } from '@/stores/emailTemplateCreateStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AddToListIcon, CodeIcon, ColorPickerIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type EmailTemplateCodeEditorProps = {
    customerVariables: EmailTemplateVariableDefinition[];
    templateVariables: EmailTemplateTemplateVariableDraft[];
    onOpenTemplateVariableDialog: () => void;
};

const MJML_ELEMENT_SNIPPETS = [
    {
        label: 'Text block',
        value: '<mj-text font-size="15px" line-height="24px" color="#334155">\n  Your text here\n</mj-text>',
    },
    {
        label: 'Button',
        value: '<mj-button background-color="#0f172a" color="#ffffff" border-radius="999px">\n  View Statement\n</mj-button>',
    },
    {
        label: 'Section',
        value: '<mj-section background-color="#ffffff" padding="24px">\n  <mj-column>\n    <mj-text>New section</mj-text>\n  </mj-column>\n</mj-section>',
    },
    {
        label: 'Image',
        value: '<mj-image src="https://placehold.co/600x240" alt="Statement preview" border-radius="12px" />',
    },
    {
        label: 'Divider',
        value: '<mj-divider border-color="#e2e8f0" />',
    },
    {
        label: 'Spacer',
        value: '<mj-spacer height="24px" />',
    },
];

const MJML_COLOR_ATTRIBUTES = [
    { label: 'Background', value: 'background-color="#f8fafc"', swatch: 'bg-muted' },
    { label: 'Text color', value: 'color="#0f172a"', swatch: 'bg-foreground' },
    { label: 'Border color', value: 'border-color="#e2e8f0"', swatch: 'bg-border' },
    { label: 'Brand background', value: 'background-color="#0f172a"', swatch: 'bg-primary' },
    { label: 'Brand text', value: 'color="#ffffff"', swatch: 'bg-primary-foreground' },
];

export function EmailTemplateCodeEditor({
    customerVariables,
    templateVariables,
    onOpenTemplateVariableDialog,
}: EmailTemplateCodeEditorProps) {
    const editorRef = useRef<HTMLTextAreaElement | null>(null);
    const subject = useEmailTemplateCreateStore((state) => state.subject);
    const mjml = useEmailTemplateCreateStore((state) => state.mjml);
    const setSubject = useEmailTemplateCreateStore((state) => state.setSubject);
    const setMjml = useEmailTemplateCreateStore((state) => state.setMjml);

    const insertIntoEditor = (snippet: string) => {
        const editor = editorRef.current;
        const start = editor?.selectionStart ?? mjml.length;
        const end = editor?.selectionEnd ?? mjml.length;
        const prefix = mjml.slice(0, start);
        const suffix = mjml.slice(end);
        const needsLeadingBreak = prefix.length > 0 && !prefix.endsWith('\n');
        const needsTrailingBreak = suffix.length > 0 && !suffix.startsWith('\n');
        const insertion = `${needsLeadingBreak ? '\n' : ''}${snippet}${needsTrailingBreak ? '\n' : ''}`;
        const nextMjml = `${prefix}${insertion}${suffix}`;
        const nextCursor = prefix.length + insertion.length;

        setMjml(nextMjml);
        requestAnimationFrame(() => {
            editor?.focus();
            editor?.setSelectionRange(nextCursor, nextCursor);
        });
    };

    return (
        <Card className="shadow-xs">
            <CardHeader className="gap-4">
                <div className="flex flex-col gap-1">
                    <CardTitle>Designer</CardTitle>
                    <CardDescription>Compose the template details and MJML source from one focused workspace.</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm">
                                <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                                Insert Variable
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-80" align="start">
                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Customer</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-72">
                                    <DropdownMenuGroup>
                                        <DropdownMenuLabel>Customer variables</DropdownMenuLabel>
                                        {customerVariables.map((variable) => (
                                            <DropdownMenuItem key={variable.key} onSelect={() => insertIntoEditor(`{{${variable.key}}}`)}>
                                                <div className="flex min-w-0 flex-col gap-0.5">
                                                    <span className="font-medium">{variable.label}</span>
                                                    <span className="truncate text-xs text-muted-foreground">{variable.key}</span>
                                                </div>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>

                            <DropdownMenuSub>
                                <DropdownMenuSubTrigger>Template</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-72">
                                    <DropdownMenuGroup>
                                        <DropdownMenuLabel>Template variables</DropdownMenuLabel>
                                        {templateVariables.length === 0 ? (
                                            <DropdownMenuItem disabled>No template variables</DropdownMenuItem>
                                        ) : (
                                            templateVariables.map((variable) => {
                                                const variableKey = `template.${variable.key}`;

                                                return (
                                                    <DropdownMenuItem key={variable.key} onSelect={() => insertIntoEditor(`{{${variableKey}}}`)}>
                                                        <div className="flex min-w-0 flex-col gap-0.5">
                                                            <span className="font-medium">{variable.label}</span>
                                                            <span className="truncate text-xs text-muted-foreground">{variableKey}</span>
                                                        </div>
                                                    </DropdownMenuItem>
                                                );
                                            })
                                        )}
                                    </DropdownMenuGroup>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>

                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                                <DropdownMenuItem onSelect={onOpenTemplateVariableDialog}>
                                    <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                                    Add template variable
                                </DropdownMenuItem>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm">
                                <HugeiconsIcon icon={CodeIcon} data-icon="inline-start" />
                                Insert Element
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-64" align="start">
                            <DropdownMenuLabel>MJML components</DropdownMenuLabel>
                            <DropdownMenuGroup>
                                {MJML_ELEMENT_SNIPPETS.map((snippet) => (
                                    <DropdownMenuItem key={snippet.label} onSelect={() => insertIntoEditor(snippet.value)}>
                                        {snippet.label}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm">
                                <HugeiconsIcon icon={ColorPickerIcon} data-icon="inline-start" />
                                Color Attribute
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-64" align="start">
                            <DropdownMenuLabel>MJML attributes</DropdownMenuLabel>
                            <DropdownMenuGroup>
                                {MJML_COLOR_ATTRIBUTES.map((attribute) => (
                                    <DropdownMenuItem key={attribute.value} onSelect={() => insertIntoEditor(attribute.value)}>
                                        <span className={`size-3 rounded-full border ${attribute.swatch}`} />
                                        <span>{attribute.label}</span>
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel>Insert inside an opening MJML tag</DropdownMenuLabel>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div className="grid gap-4">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="email-template-subject">Subject</Label>
                        <Input
                            id="email-template-subject"
                            placeholder="Monthly statement for {{customer.fullName}}"
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                        />
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor="email-template-mjml">MJML</Label>
                    <Textarea
                        ref={editorRef}
                        id="email-template-mjml"
                        value={mjml}
                        onChange={(event) => setMjml(event.target.value)}
                        className="min-h-140 resize-y font-mono text-xs leading-5"
                        spellCheck={false}
                    />
                </div>
            </CardContent>
        </Card>
    );
}
