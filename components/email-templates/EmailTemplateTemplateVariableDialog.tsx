'use client';

import { useMemo, useState } from 'react';
import type { EmailTemplateTemplateVariableDraft } from '@/components/email-templates/email-template-create.types';
import type { EmailTemplateVariableType } from '@/lib/email-templates/variables';
import { TEMPLATE_VARIABLE_KEY_PATTERN } from '@/lib/email-templates/variables';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

const VARIABLE_TYPES: Array<{ value: EmailTemplateVariableType; label: string }> = [
    { value: 'string', label: 'String' },
    { value: 'url', label: 'URL' },
];

type EmailTemplateTemplateVariableDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    variable: EmailTemplateTemplateVariableDraft | null;
    existingVariables: EmailTemplateTemplateVariableDraft[];
    onSave: (variable: EmailTemplateTemplateVariableDraft) => void;
};

function normalizeKey(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/[^a-zA-Z0-9_]+/g, '_')
        .replace(/^_+/, '')
        .replace(/_+$/g, '');
}

export function EmailTemplateTemplateVariableDialog({
    open,
    onOpenChange,
    variable,
    existingVariables,
    onSave,
}: EmailTemplateTemplateVariableDialogProps) {
    const [label, setLabel] = useState(variable?.label ?? '');
    const [key, setKey] = useState(variable?.key ?? '');
    const [type, setType] = useState<EmailTemplateVariableType>(variable?.type ?? 'string');
    const [keyTouched, setKeyTouched] = useState(Boolean(variable));

    const error = useMemo(() => {
        const trimmedLabel = label.trim();
        const trimmedKey = key.trim();

        if (!trimmedLabel) {
            return 'Variable label is required.';
        }

        if (!TEMPLATE_VARIABLE_KEY_PATTERN.test(trimmedKey)) {
            return 'Use letters, numbers, and underscores. Start with a letter.';
        }

        const duplicate = existingVariables.some((entry) => entry.key === trimmedKey && entry.key !== variable?.key);
        if (duplicate) {
            return 'A template variable with this key already exists.';
        }

        return null;
    }, [existingVariables, key, label, variable?.key]);

    const handleLabelChange = (value: string) => {
        setLabel(value);

        if (!keyTouched) {
            setKey(normalizeKey(value));
        }
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (error) {
            return;
        }

        onSave({
            key: key.trim(),
            label: label.trim(),
            type,
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <DialogHeader>
                        <DialogTitle>{variable ? 'Edit template variable' : 'Add template variable'}</DialogTitle>
                        <DialogDescription>Template variables are inserted as template.key and saved with this email template.</DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="template-variable-label">Label</Label>
                            <Input
                                id="template-variable-label"
                                value={label}
                                onChange={(event) => handleLabelChange(event.target.value)}
                                placeholder="File link"
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="template-variable-key">Key</Label>
                                <Input
                                    id="template-variable-key"
                                    value={key}
                                    onChange={(event) => {
                                        setKeyTouched(true);
                                        setKey(normalizeKey(event.target.value));
                                    }}
                                    placeholder="file_link"
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label>Type</Label>
                                <Select value={type} onValueChange={(value) => setType(value as EmailTemplateVariableType)}>
                                    <SelectTrigger className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            {VARIABLE_TYPES.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {error ? <p className="text-xs text-destructive">{error}</p> : null}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={Boolean(error)}>
                            <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                            Save variable
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
