"use client";

import { customerFields, transactionFields } from "@/config/template-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
    StatementTemplateDefinition,
    StatementTemplateDefinitionIssue,
} from "./statement-template-definition";
import { getStatementTemplateDetectedFields } from "./statement-template-definition";
import type { Diagnostic } from "./dsl/types";
import type { StatementTemplateEditorCatalogs } from "./template-workbench.types";

type DefinitionPanelProps = {
    definition: StatementTemplateDefinition;
    catalogs: StatementTemplateEditorCatalogs;
    isEditing: boolean;
    onDefinitionChange: (updater: (definition: StatementTemplateDefinition) => StatementTemplateDefinition) => void;
    onPreviewSampleDataChange: (value: string) => void;
    validationIssues: StatementTemplateDefinitionIssue[];
    layoutDiagnostics: Diagnostic[];
    dataDiagnostics: Diagnostic[];
};

function PanelShell({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    return (
        <section className="flex h-full flex-col overflow-hidden bg-muted/20">
            <div className="border-b bg-background px-6 py-5">
                <h2 className="text-xl font-semibold text-foreground">{title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto flex max-w-5xl flex-col gap-6">{children}</div>
            </div>
        </section>
    );
}

function FieldSelectionCard({
    title,
    description,
    allFields,
    requiredFields,
    disabled,
    onRequiredToggle,
}: {
    title: string;
    description: string;
    allFields: ReadonlyArray<{ key: string; label: string; type: string }>;
    requiredFields: string[];
    disabled: boolean;
    onRequiredToggle: (fieldKey: string, checked: boolean) => void;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
                {allFields.map((field) => {
                    const checked = requiredFields.includes(field.key);
                    return (
                        <label key={field.key} className="flex items-start gap-3 rounded-lg border p-3">
                            <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={(event) => onRequiredToggle(field.key, event.target.checked)}
                                className="mt-1"
                            />
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-foreground">{field.label}</span>
                                    <Badge variant="secondary" className="capitalize">
                                        {field.type}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">{field.key}</p>
                            </div>
                        </label>
                    );
                })}
            </CardContent>
        </Card>
    );
}

function FieldBadgeList({
    title,
    description,
    fields,
}: {
    title: string;
    description: string;
    fields: ReadonlyArray<{ key: string; label: string; type: string }>;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
                {fields.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                        {fields.map((field) => (
                            <Badge key={field.key} variant="secondary" className="gap-2 rounded-full px-3 py-1 text-xs font-medium">
                                <span>{field.label}</span>
                                <span className="text-muted-foreground">{field.key}</span>
                            </Badge>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground">
                        No fields are detected from the current layout yet.
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function CatalogSelect({
    label,
    placeholder,
    value,
    disabled,
    options,
    onValueChange,
}: {
    label: string;
    placeholder: string;
    value: string | null;
    disabled: boolean;
    options: StatementTemplateEditorCatalogs[keyof StatementTemplateEditorCatalogs];
    onValueChange: (value: string | null) => void;
}) {
    return (
        <div className="grid gap-2">
            <Label>{label}</Label>
            <Select value={value ?? "__none__"} onValueChange={(next) => onValueChange(next === "__none__" ? null : next)} disabled={disabled}>
                <SelectTrigger>
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {options.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                            {option.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {value ? (
                <p className="text-xs text-muted-foreground">
                    {(options.find((option) => option.id === value)?.summary ?? options.find((option) => option.id === value)?.description) || "Selected"}
                </p>
            ) : null}
        </div>
    );
}

export function DataContractPanel({
    definition,
    isEditing,
    onDefinitionChange,
}: Pick<DefinitionPanelProps, "definition" | "isEditing" | "onDefinitionChange">) {
    const detectedFields = getStatementTemplateDetectedFields(definition);
    const detectedCustomerFields = customerFields.filter((field) => detectedFields.customerFields.includes(field.key));
    const detectedTransactionFields = transactionFields.filter((field) => detectedFields.transactionFields.includes(field.key));
    const additionalCustomerRequired = definition.dataContract.customerFields.required.filter(
        (field) => !detectedFields.customerFields.includes(field),
    );
    const additionalTransactionRequired = definition.dataContract.transactionFields.required.filter(
        (field) => !detectedFields.transactionFields.includes(field),
    );

    return (
        <PanelShell
            title="Data Contract"
            description="The editor detects customer and transaction fields directly from the layout. Use advanced overrides only when a workflow needs extra data that the design does not reference yet."
        >
            <div className="grid gap-6 xl:grid-cols-2">
                <FieldBadgeList
                    title="Detected Customer Fields"
                    description="These fields are automatically derived from variables used in the design."
                    fields={detectedCustomerFields}
                />

                <FieldBadgeList
                    title="Detected Transaction Fields"
                    description="These fields are automatically derived from table columns and transaction expressions in the design."
                    fields={detectedTransactionFields}
                />
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <FieldSelectionCard
                    title="Advanced Customer Overrides"
                    description="Optionally require extra customer fields even when the design does not reference them yet."
                    allFields={customerFields.filter((field) => !detectedFields.customerFields.includes(field.key))}
                    requiredFields={additionalCustomerRequired}
                    disabled={!isEditing}
                    onRequiredToggle={(fieldKey, checked) =>
                        onDefinitionChange((current) => {
                            const currentDetectedFields = getStatementTemplateDetectedFields(current);
                            const additionalRequired = checked
                                ? [...current.dataContract.customerFields.required.filter((field) => !currentDetectedFields.customerFields.includes(field)), fieldKey]
                                : current.dataContract.customerFields.required.filter(
                                      (field) => field !== fieldKey && !currentDetectedFields.customerFields.includes(field),
                                  );
                            const required = [...currentDetectedFields.customerFields, ...additionalRequired];
                            return {
                                ...current,
                                dataContract: {
                                    ...current.dataContract,
                                    customerFields: {
                                        required,
                                        optional: customerFields.map((field) => field.key).filter((field) => !required.includes(field)),
                                    },
                                },
                            };
                        })
                    }
                />

                <FieldSelectionCard
                    title="Advanced Transaction Overrides"
                    description="Optionally require extra transaction fields for downstream rules or delivery flows."
                    allFields={transactionFields.filter((field) => !detectedFields.transactionFields.includes(field.key))}
                    requiredFields={additionalTransactionRequired}
                    disabled={!isEditing}
                    onRequiredToggle={(fieldKey, checked) =>
                        onDefinitionChange((current) => {
                            const currentDetectedFields = getStatementTemplateDetectedFields(current);
                            const additionalRequired = checked
                                ? [...current.dataContract.transactionFields.required.filter((field) => !currentDetectedFields.transactionFields.includes(field)), fieldKey]
                                : current.dataContract.transactionFields.required.filter(
                                      (field) => field !== fieldKey && !currentDetectedFields.transactionFields.includes(field),
                                  );
                            const required = [...currentDetectedFields.transactionFields, ...additionalRequired];
                            return {
                                ...current,
                                dataContract: {
                                    ...current.dataContract,
                                    transactionFields: {
                                        required,
                                        optional: transactionFields.map((field) => field.key).filter((field) => !required.includes(field)),
                                    },
                                },
                            };
                        })
                    }
                />
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Transaction Usage</CardTitle>
                    <CardDescription>Define whether transactions are mandatory and how the layout behaves when no rows match the audience scope.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <div className="grid gap-2">
                        <Label>Mode</Label>
                        <Select
                            value={definition.dataContract.transactionUsage.mode}
                            disabled={!isEditing}
                            onValueChange={(value) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    dataContract: {
                                        ...current.dataContract,
                                        transactionUsage: {
                                            ...current.dataContract.transactionUsage,
                                            mode: value as StatementTemplateDefinition["dataContract"]["transactionUsage"]["mode"],
                                        },
                                    },
                                }))
                            }
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="required">Required</SelectItem>
                                <SelectItem value="optional">Optional</SelectItem>
                                <SelectItem value="empty_allowed">Empty Allowed</SelectItem>
                                <SelectItem value="summary_only">Summary Only</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <Label>Empty State</Label>
                        <Select
                            value={definition.dataContract.transactionUsage.emptyState}
                            disabled={!isEditing}
                            onValueChange={(value) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    dataContract: {
                                        ...current.dataContract,
                                        transactionUsage: {
                                            ...current.dataContract.transactionUsage,
                                            emptyState: value as StatementTemplateDefinition["dataContract"]["transactionUsage"]["emptyState"],
                                        },
                                    },
                                }))
                            }
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="render_empty_table">Render Empty Table</SelectItem>
                                <SelectItem value="hide_table">Hide Table</SelectItem>
                                <SelectItem value="show_message">Show Message</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-3 rounded-lg border p-4 md:col-span-2">
                        <input
                            type="checkbox"
                            checked={definition.dataContract.statementPeriod.required}
                            disabled={!isEditing}
                            onChange={(event) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    dataContract: {
                                        ...current.dataContract,
                                        statementPeriod: {
                                            ...current.dataContract.statementPeriod,
                                            required: event.target.checked,
                                        },
                                    },
                                }))
                            }
                        />
                        <div className="min-w-0">
                            <p className="text-sm font-medium">Require statement period</p>
                            <p className="text-xs text-muted-foreground">Turn this on when the template cannot render without a statement-period input.</p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </PanelShell>
    );
}

export function AudiencePanel({
    definition,
    catalogs,
    isEditing,
    onDefinitionChange,
}: Pick<DefinitionPanelProps, "definition" | "catalogs" | "isEditing" | "onDefinitionChange">) {
    return (
        <PanelShell
            title="Audience"
            description="Attach the template to saved customer and transaction filters instead of embedding audience logic directly in the layout."
        >
            <Card>
                <CardHeader>
                    <CardTitle>Saved Filter References</CardTitle>
                    <CardDescription>Attach this template to audience definitions owned by the Customers and Transactions modules.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <CatalogSelect
                        label="Customer Filter"
                        placeholder="Choose a customer filter"
                        value={definition.audienceScope.customerFilterRef}
                        disabled={!isEditing}
                        options={catalogs.customerFilters}
                        onValueChange={(value) =>
                            onDefinitionChange((current) => ({
                                ...current,
                                audienceScope: {
                                    ...current.audienceScope,
                                    customerFilterRef: value,
                                },
                            }))
                        }
                    />
                    <CatalogSelect
                        label="Transaction Filter"
                        placeholder="Choose a transaction filter"
                        value={definition.audienceScope.transactionFilterRef}
                        disabled={!isEditing}
                        options={catalogs.transactionFilters}
                        onValueChange={(value) =>
                            onDefinitionChange((current) => ({
                                ...current,
                                audienceScope: {
                                    ...current.audienceScope,
                                    transactionFilterRef: value,
                                },
                            }))
                        }
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Scope Rules</CardTitle>
                    <CardDescription>Control whether this template can run without saved customer and transaction filters.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <label className="flex items-start gap-3 rounded-lg border p-4">
                        <input
                            type="checkbox"
                            checked={definition.audienceScope.requiresCustomerFilter}
                            disabled={!isEditing}
                            onChange={(event) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    audienceScope: {
                                        ...current.audienceScope,
                                        requiresCustomerFilter: event.target.checked,
                                    },
                                }))
                            }
                        />
                        <div>
                            <p className="text-sm font-medium">Require customer filter</p>
                            <p className="text-xs text-muted-foreground">Prevent workflow execution until a saved customer audience is attached.</p>
                        </div>
                    </label>
                    <label className="flex items-start gap-3 rounded-lg border p-4">
                        <input
                            type="checkbox"
                            checked={definition.audienceScope.requiresTransactionFilter}
                            disabled={!isEditing}
                            onChange={(event) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    audienceScope: {
                                        ...current.audienceScope,
                                        requiresTransactionFilter: event.target.checked,
                                    },
                                }))
                            }
                        />
                        <div>
                            <p className="text-sm font-medium">Require transaction filter</p>
                            <p className="text-xs text-muted-foreground">Prevent workflow execution until a saved transaction scope is attached.</p>
                        </div>
                    </label>
                </CardContent>
            </Card>
        </PanelShell>
    );
}

export function RuntimePanel({
    definition,
    isEditing,
    onDefinitionChange,
}: Pick<DefinitionPanelProps, "definition" | "isEditing" | "onDefinitionChange">) {
    const artifactOptions: Array<StatementTemplateDefinition["runtime"]["artifacts"][number]> = ["pdf", "summary_json"];
    const inputOptions = ["statement.period.from", "statement.period.to", "statement.generatedAt"];

    return (
        <PanelShell
            title="Runtime"
            description="Capture the generation-time metadata that a workflow needs to render, encrypt, and persist statement artifacts."
        >
            <Card>
                <CardHeader>
                    <CardTitle>Output Templates</CardTitle>
                    <CardDescription>Configure password and storage rules with allowed runtime interpolation tokens.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <div className="grid gap-2">
                        <Label htmlFor="runtime-password">PDF password template</Label>
                        <Input
                            id="runtime-password"
                            value={definition.runtime.pdfPasswordTemplate}
                            disabled={!isEditing}
                            placeholder="{{customer.uid}}"
                            onChange={(event) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    runtime: {
                                        ...current.runtime,
                                        pdfPasswordTemplate: event.target.value,
                                    },
                                }))
                            }
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="runtime-folder">Storage folder template</Label>
                        <Input
                            id="runtime-folder"
                            value={definition.runtime.storageFolderTemplate}
                            disabled={!isEditing}
                            placeholder="/statements/{{customer.uid}}"
                            onChange={(event) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    runtime: {
                                        ...current.runtime,
                                        storageFolderTemplate: event.target.value,
                                    },
                                }))
                            }
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>PDF profile</Label>
                        <Select
                            value={definition.runtime.pdfOption}
                            disabled={!isEditing}
                            onValueChange={(value) =>
                                onDefinitionChange((current) => ({
                                    ...current,
                                    runtime: {
                                        ...current.runtime,
                                        pdfOption: value as StatementTemplateDefinition["runtime"]["pdfOption"],
                                    },
                                }))
                            }
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="standard">Standard</SelectItem>
                                <SelectItem value="high-quality">High Quality</SelectItem>
                                <SelectItem value="compressed">Compressed</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Required Runtime Inputs</CardTitle>
                    <CardDescription>Declare which workflow-provided values must exist before rendering can start.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                    {inputOptions.map((inputOption) => {
                        const checked = definition.runtime.requiredInputs.includes(inputOption);
                        return (
                            <label key={inputOption} className="flex items-start gap-3 rounded-lg border p-3">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!isEditing}
                                    onChange={(event) =>
                                        onDefinitionChange((current) => ({
                                            ...current,
                                            runtime: {
                                                ...current.runtime,
                                                requiredInputs: event.target.checked
                                                    ? [...current.runtime.requiredInputs, inputOption]
                                                    : current.runtime.requiredInputs.filter((entry) => entry !== inputOption),
                                            },
                                        }))
                                    }
                                />
                                <span className="text-sm">{inputOption}</span>
                            </label>
                        );
                    })}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Artifacts</CardTitle>
                    <CardDescription>Choose which outputs a future workflow run should expect from this template.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                    {artifactOptions.map((artifact) => {
                        const checked = definition.runtime.artifacts.includes(artifact);
                        return (
                            <label key={artifact} className="flex items-start gap-3 rounded-lg border p-3">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!isEditing}
                                    onChange={(event) =>
                                        onDefinitionChange((current) => ({
                                            ...current,
                                            runtime: {
                                                ...current.runtime,
                                                artifacts: event.target.checked
                                                    ? [...current.runtime.artifacts, artifact]
                                                    : current.runtime.artifacts.filter((entry) => entry !== artifact),
                                            },
                                        }))
                                    }
                                />
                                <span className="text-sm capitalize">{artifact.replace("_", " ")}</span>
                            </label>
                        );
                    })}
                </CardContent>
            </Card>
        </PanelShell>
    );
}

export function WorkflowCompatibilityPanel({
    definition,
    catalogs,
    isEditing,
    onDefinitionChange,
}: Pick<DefinitionPanelProps, "definition" | "catalogs" | "isEditing" | "onDefinitionChange">) {
    const channels: Array<StatementTemplateDefinition["workflowCompatibility"]["deliveryChannels"][number]> = ["email", "sms", "whatsapp"];

    return (
        <PanelShell
            title="Workflow Compatibility"
            description="Keep future workflow-facing metadata with the template now, so downstream delivery and artifact nodes do not need to infer intent from the DSL."
        >
            <Card>
                <CardHeader>
                    <CardTitle>Supported Delivery Channels</CardTitle>
                    <CardDescription>Select which downstream delivery nodes this template is prepared to feed.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-3">
                    {channels.map((channel) => {
                        const checked = definition.workflowCompatibility.deliveryChannels.includes(channel);
                        return (
                            <label key={channel} className="flex items-start gap-3 rounded-lg border p-3">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!isEditing}
                                    onChange={(event) =>
                                        onDefinitionChange((current) => ({
                                            ...current,
                                            workflowCompatibility: {
                                                ...current.workflowCompatibility,
                                                deliveryChannels: event.target.checked
                                                    ? [...current.workflowCompatibility.deliveryChannels, channel]
                                                    : current.workflowCompatibility.deliveryChannels.filter((entry) => entry !== channel),
                                            },
                                        }))
                                    }
                                />
                                <span className="text-sm uppercase">{channel}</span>
                            </label>
                        );
                    })}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Communication Bindings</CardTitle>
                    <CardDescription>Point each channel to the communication template that should consume the generated statement artifact later.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                    <CatalogSelect
                        label="Email template"
                        placeholder="Choose an email template"
                        value={definition.workflowCompatibility.communicationTemplateBindings.email}
                        disabled={!isEditing}
                        options={catalogs.emailTemplates}
                        onValueChange={(value) =>
                            onDefinitionChange((current) => ({
                                ...current,
                                workflowCompatibility: {
                                    ...current.workflowCompatibility,
                                    communicationTemplateBindings: {
                                        ...current.workflowCompatibility.communicationTemplateBindings,
                                        email: value,
                                    },
                                },
                            }))
                        }
                    />
                    <CatalogSelect
                        label="SMS template"
                        placeholder="Choose an SMS template"
                        value={definition.workflowCompatibility.communicationTemplateBindings.sms}
                        disabled={!isEditing}
                        options={catalogs.smsTemplates}
                        onValueChange={(value) =>
                            onDefinitionChange((current) => ({
                                ...current,
                                workflowCompatibility: {
                                    ...current.workflowCompatibility,
                                    communicationTemplateBindings: {
                                        ...current.workflowCompatibility.communicationTemplateBindings,
                                        sms: value,
                                    },
                                },
                            }))
                        }
                    />
                    <CatalogSelect
                        label="WhatsApp template"
                        placeholder="Choose a WhatsApp template"
                        value={definition.workflowCompatibility.communicationTemplateBindings.whatsapp}
                        disabled={!isEditing}
                        options={catalogs.whatsappTemplates}
                        onValueChange={(value) =>
                            onDefinitionChange((current) => ({
                                ...current,
                                workflowCompatibility: {
                                    ...current.workflowCompatibility,
                                    communicationTemplateBindings: {
                                        ...current.workflowCompatibility.communicationTemplateBindings,
                                        whatsapp: value,
                                    },
                                },
                            }))
                        }
                    />
                </CardContent>
            </Card>
        </PanelShell>
    );
}

export function ValidationPanel({
    definition,
    isEditing,
    onDefinitionChange,
    onPreviewSampleDataChange,
    layoutDiagnostics,
    dataDiagnostics,
    validationIssues,
}: Pick<
    DefinitionPanelProps,
    "definition" | "isEditing" | "onDefinitionChange" | "onPreviewSampleDataChange" | "layoutDiagnostics" | "dataDiagnostics" | "validationIssues"
>) {
    const issueGroups = {
        layout: validationIssues.filter((issue) => issue.category === "layout"),
        dataContract: validationIssues.filter((issue) => issue.category === "dataContract"),
        audience: validationIssues.filter((issue) => issue.category === "audience"),
        runtime: validationIssues.filter((issue) => issue.category === "runtime"),
        workflow: validationIssues.filter((issue) => issue.category === "workflow"),
    };

    return (
        <PanelShell
            title="Preview & Validation"
            description="Review layout, contract, audience, runtime, and workflow readiness together. The sample JSON editor remains available here as an advanced preview fallback."
        >
            <Card>
                <CardHeader>
                    <CardTitle>Preview Inputs</CardTitle>
                    <CardDescription>Use statement period metadata plus sample JSON to verify the layout against realistic data before publishing.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="preview-from">Statement period from</Label>
                            <Input
                                id="preview-from"
                                type="date"
                                value={definition.preview.sampleStatementPeriod.from}
                                disabled={!isEditing}
                                onChange={(event) =>
                                    onDefinitionChange((current) => ({
                                        ...current,
                                        preview: {
                                            ...current.preview,
                                            sampleStatementPeriod: {
                                                ...current.preview.sampleStatementPeriod,
                                                from: event.target.value,
                                            },
                                        },
                                    }))
                                }
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="preview-to">Statement period to</Label>
                            <Input
                                id="preview-to"
                                type="date"
                                value={definition.preview.sampleStatementPeriod.to}
                                disabled={!isEditing}
                                onChange={(event) =>
                                    onDefinitionChange((current) => ({
                                        ...current,
                                        preview: {
                                            ...current.preview,
                                            sampleStatementPeriod: {
                                                ...current.preview.sampleStatementPeriod,
                                                to: event.target.value,
                                            },
                                        },
                                    }))
                                }
                            />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="preview-sample-json">Sample preview JSON</Label>
                        <Textarea
                            id="preview-sample-json"
                            value={definition.preview.sampleData}
                            disabled={!isEditing}
                            onChange={(event) => onPreviewSampleDataChange(event.target.value)}
                            className="min-h-80 font-mono text-xs"
                        />
                    </div>
                </CardContent>
            </Card>

            <ValidationCard title="Layout diagnostics" diagnostics={layoutDiagnostics} />
            <ValidationCard title="Sample data diagnostics" diagnostics={dataDiagnostics} />
            <IssueCard title="Data contract checks" issues={issueGroups.dataContract} />
            <IssueCard title="Audience checks" issues={issueGroups.audience} />
            <IssueCard title="Runtime checks" issues={issueGroups.runtime} />
            <IssueCard title="Workflow checks" issues={issueGroups.workflow} />
        </PanelShell>
    );
}

function ValidationCard({ title, diagnostics }: { title: string; diagnostics: Diagnostic[] }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{diagnostics.length ? `${diagnostics.length} item(s)` : "No issues detected"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {diagnostics.length ? diagnostics.map((diagnostic, index) => (
                    <div key={`${diagnostic.code}-${diagnostic.offset}-${index}`} className="rounded-lg border p-3">
                        <div className="flex items-center gap-2">
                            <Badge variant={diagnostic.severity === "error" ? "destructive" : "secondary"}>{diagnostic.severity}</Badge>
                            <span className="text-xs text-muted-foreground">{diagnostic.code}</span>
                        </div>
                        <p className="mt-2 text-sm text-foreground">{diagnostic.message}</p>
                    </div>
                )) : <p className="text-sm text-muted-foreground">Everything looks good here.</p>}
            </CardContent>
        </Card>
    );
}

function IssueCard({ title, issues }: { title: string; issues: StatementTemplateDefinitionIssue[] }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{issues.length ? `${issues.length} item(s)` : "No issues detected"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {issues.length ? issues.map((issue, index) => (
                    <div key={`${issue.category}-${index}`} className="rounded-lg border p-3">
                        <div className="flex items-center gap-2">
                            <Badge variant={issue.severity === "error" ? "destructive" : "secondary"}>{issue.severity}</Badge>
                            <span className="text-xs uppercase text-muted-foreground">{issue.category}</span>
                        </div>
                        <p className="mt-2 text-sm text-foreground">{issue.message}</p>
                    </div>
                )) : <p className="text-sm text-muted-foreground">Everything looks good here.</p>}
            </CardContent>
        </Card>
    );
}

export function DefinitionActions({
    definition,
    isEditing,
    onDefinitionChange,
}: Pick<DefinitionPanelProps, "definition" | "isEditing" | "onDefinitionChange">) {
    return (
        <div className="flex flex-wrap gap-2">
            <Button
                variant="outline"
                size="sm"
                disabled={!isEditing}
                onClick={() =>
                    onDefinitionChange((current) => ({
                        ...current,
                        workflowCompatibility: {
                            ...current.workflowCompatibility,
                            requiredWorkflowVariables: Array.from(
                                new Set([
                                    ...current.workflowCompatibility.requiredWorkflowVariables,
                                    "statement.period.from",
                                    "statement.period.to",
                                ]),
                            ),
                        },
                    }))
                }
            >
                Add Statement Period Inputs
            </Button>
            <Button
                variant="outline"
                size="sm"
                disabled={!isEditing}
                onClick={() =>
                    onDefinitionChange((current) => ({
                        ...current,
                        runtime: {
                            ...current.runtime,
                            requiredInputs: Array.from(new Set([...current.runtime.requiredInputs, "statement.generatedAt"])),
                        },
                    }))
                }
            >
                Require Generation Timestamp
            </Button>
            <Badge variant="secondary">Transaction table source: {definition.dataContract.components.transactionTable.source}</Badge>
        </div>
    );
}
