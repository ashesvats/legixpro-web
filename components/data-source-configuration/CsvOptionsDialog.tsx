'use client';

import { useMemo, useState } from 'react';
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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { commonDelimiters } from '@/components/data-source-configuration/data-source-configuration.utils';
import type { CsvParsingConfig } from '@/components/data-source-configuration/data-source-configuration.types';

type CsvOptionsDialogProps = {
    open: boolean;
    value: CsvParsingConfig;
    onOpenChange: (open: boolean) => void;
    onSave: (value: CsvParsingConfig) => void;
};

function delimiterPreset(value: string) {
    return commonDelimiters.some((option) => option.value === value) ? value : 'custom';
}

function displayDelimiter(value: string) {
    return value === '\t' ? 'Tab' : value;
}

export function CsvOptionsDialog({ open, value, onOpenChange, onSave }: CsvOptionsDialogProps) {
    const [draft, setDraft] = useState(value);
    const selectedPreset = useMemo(() => delimiterPreset(draft.delimiter), [draft.delimiter]);

    const saveDraft = () => {
        onSave({
            delimiter: draft.delimiter || ',',
            textQualifier: draft.textQualifier,
            escapeCharacter: draft.escapeCharacter || draft.textQualifier || '"',
        });
        onOpenChange(false);
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (nextOpen) {
                    setDraft(value);
                }
                onOpenChange(nextOpen);
            }}
        >
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>CSV Options</DialogTitle>
                    <DialogDescription>Set parsing options before reading headers from the selected sample file.</DialogDescription>
                </DialogHeader>

                <div className="grid gap-4">
                    <div className="grid gap-2">
                        <Label>Delimiter</Label>
                        <Select
                            value={selectedPreset}
                            onValueChange={(nextValue) => {
                                if (nextValue === 'custom') {
                                    setDraft((current) => ({ ...current, delimiter: current.delimiter && delimiterPreset(current.delimiter) === 'custom' ? current.delimiter : '' }));
                                    return;
                                }

                                setDraft((current) => ({ ...current, delimiter: nextValue }));
                            }}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {commonDelimiters.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>

                    {selectedPreset === 'custom' ? (
                        <div className="grid gap-2">
                            <Label htmlFor="custom-delimiter">Custom delimiter</Label>
                            <Input
                                id="custom-delimiter"
                                value={draft.delimiter}
                                maxLength={4}
                                onChange={(event) => setDraft((current) => ({ ...current, delimiter: event.target.value }))}
                                placeholder="Enter delimiter"
                            />
                        </div>
                    ) : (
                        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                            Current delimiter: <span className="font-mono text-foreground">{displayDelimiter(draft.delimiter)}</span>
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="text-qualifier">Text qualifier</Label>
                            <Input
                                id="text-qualifier"
                                value={draft.textQualifier}
                                maxLength={2}
                                onChange={(event) => setDraft((current) => ({ ...current, textQualifier: event.target.value }))}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="escape-character">Escape character</Label>
                            <Input
                                id="escape-character"
                                value={draft.escapeCharacter}
                                maxLength={2}
                                onChange={(event) => setDraft((current) => ({ ...current, escapeCharacter: event.target.value }))}
                            />
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="button" onClick={saveDraft}>Apply Options</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
