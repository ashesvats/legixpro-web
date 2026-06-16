"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { LockIcon, Folder01Icon, ValidationIcon } from "@hugeicons/core-free-icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PdfOption, TemplateSettings } from "@/stores/templateEditorStore";

type TemplateSettingsPanelProps = {
    settings: TemplateSettings;
    isEditing: boolean;
    onSettingsChange: (settings: Partial<TemplateSettings>) => void;
};

const pdfOptions: Array<{ value: PdfOption; label: string; description: string }> = [
    { value: "standard", label: "Standard", description: "Balanced quality and file size. Recommended for most statements." },
    { value: "high-quality", label: "High Quality", description: "Maximum image quality with larger file size. Best for archival." },
    { value: "compressed", label: "Compressed", description: "Optimized file size with acceptable quality. Best for email delivery." },
];

export function TemplateSettingsPanel({ settings, isEditing, onSettingsChange }: TemplateSettingsPanelProps) {
    return (
        <section className="flex h-full flex-col overflow-hidden bg-muted/20">
            <div className="border-b bg-background px-6 py-5">
                <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <HugeiconsIcon icon={LockIcon} />
                    Settings
                </div>
                <h2 className="mt-2 text-xl font-semibold text-foreground">Template Settings</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Configure PDF password, storage location, and PDF generation options. These settings take effect when the template is used in a workflow.
                </p>
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className="mx-auto max-w-2xl space-y-8 p-6">
                    {/* PDF Password */}
                    <div className="rounded-2xl border bg-background p-6 shadow-xs">
                        <div className="flex items-start gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-dashed bg-muted/40">
                                <HugeiconsIcon icon={LockIcon} className="size-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 space-y-3">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">PDF Password</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Set a password to protect the generated PDF. Use a customer variable like{" "}
                                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{"{{customer.uid}}"}</code>{" "}
                                        or a fixed value. Leave empty for no password.
                                    </p>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="pdf-password">Password</Label>
                                    <Input
                                        id="pdf-password"
                                        placeholder='e.g. {{customer.uid}} or a fixed password'
                                        value={settings.pdfPassword}
                                        onChange={(event) => onSettingsChange({ pdfPassword: event.target.value })}
                                        disabled={!isEditing}
                                    />
                                    {settings.pdfPassword ? (
                                        <p className="text-xs text-muted-foreground">
                                            PDF will be encrypted with: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{settings.pdfPassword}</code>
                                        </p>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">No password — the PDF will not be encrypted.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Storage Option */}
                    <div className="rounded-2xl border bg-background p-6 shadow-xs">
                        <div className="flex items-start gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-dashed bg-muted/40">
                                <HugeiconsIcon icon={Folder01Icon} className="size-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 space-y-3">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">Storage Folder</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Directory path where generated PDFs will be saved. This is used by the workflow runner when generating statements.
                                    </p>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="storage-folder">Folder Path</Label>
                                    <Input
                                        id="storage-folder"
                                        placeholder="e.g. /statements/monthly"
                                        value={settings.storageFolder}
                                        onChange={(event) => onSettingsChange({ storageFolder: event.target.value })}
                                        disabled={!isEditing}
                                    />
                                    {settings.storageFolder ? (
                                        <p className="text-xs text-muted-foreground">
                                            PDFs will be saved to: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{settings.storageFolder}</code>
                                        </p>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">No folder specified — the workflow default will be used.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* PDF Options */}
                    <div className="rounded-2xl border bg-background p-6 shadow-xs">
                        <div className="flex items-start gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-dashed bg-muted/40">
                                <HugeiconsIcon icon={ValidationIcon} className="size-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 space-y-3">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">PDF Generation Option</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Choose the PDF quality profile for statement generation. This affects image resolution, compression, and file size.
                                    </p>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Quality Profile</Label>
                                    <Select
                                        value={settings.pdfOption}
                                        onValueChange={(value) => onSettingsChange({ pdfOption: value as PdfOption })}
                                        disabled={!isEditing}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select PDF option" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                {pdfOptions.map((option) => (
                                                    <SelectItem key={option.value} value={option.value}>
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-3 pt-2">
                                    {pdfOptions.map((option) => (
                                        <button
                                            key={option.value}
                                            type="button"
                                            disabled={!isEditing}
                                            onClick={() => onSettingsChange({ pdfOption: option.value })}
                                            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${settings.pdfOption === option.value
                                                    ? "border-primary bg-primary/5"
                                                    : "border-border hover:bg-accent/40"
                                                } ${!isEditing ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                                        >
                                            <div className="flex size-5 shrink-0 items-center justify-center rounded-full border">
                                                {settings.pdfOption === option.value ? (
                                                    <div className="size-3 rounded-full bg-primary" />
                                                ) : null}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-medium text-foreground">{option.label}</p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">{option.description}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}