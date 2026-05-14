"use client";

import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    AlertCircleIcon,
    ArrowRight01Icon,
    Calendar01Icon,
    CheckmarkCircle01Icon,
    Database01Icon,
    FileValidationIcon,
    FloppyDiskIcon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

const DATA_SOURCE_CONFIG_KEY = "__dataSourceConfiguration";
const SAMPLE_DATE = new Date(2026, 4, 15);

type WizardStepId = "master" | "transaction" | "mapping" | "review";
type DatasetId = "master" | "transaction";
type FileType = "csv" | "api" | "database" | "s3";
type PathType = "static" | "dynamic";
type DateFormat = "DD-MM-YY" | "DD-MM-YYYY" | "YYYY-MM-DD";
type ValidationStatus = "idle" | "valid" | "invalid";

type CsvDatasetConfig = {
    id: DatasetId;
    label: string;
    fileType: FileType;
    pathType: PathType;
    pathTemplate: string;
    dateVariable: "date";
    dateFormat: DateFormat;
    resolvedSamplePath: string;
    detectedHeaders: string[];
};

export type TemplateDataSourceConfiguration = {
    version: 1;
    sources: Record<DatasetId, CsvDatasetConfig>;
    keyMapping: {
        masterPrimaryKey: string;
        transactionForeignKey: string;
    };
    updatedAt?: string;
};

type DatasetValidation = {
    status: ValidationStatus;
    message: string;
};

type ValidationState = Record<DatasetId | "mapping", DatasetValidation>;

type DataSourceConfigurationPanelProps = {
    dataSource: string;
    readOnly: boolean;
    isSaving: boolean;
    onSaveConfiguration: (nextDataSource: string) => Promise<boolean>;
};

const wizardSteps: Array<{ id: WizardStepId; title: string; description: string }> = [
    { id: "master", title: "Master Data Source", description: "Configure and validate master data" },
    { id: "transaction", title: "Transaction Data Source", description: "Configure and validate transaction data" },
    { id: "mapping", title: "Key Mapping", description: "Map primary and foreign keys" },
    { id: "review", title: "Review & Save", description: "Review all settings and save" },
];

const variableOptions = [
    { token: "{date}", label: "Date" },
    { token: "{month}", label: "Month" },
    { token: "{year}", label: "Year" },
];

const dateFormats: DateFormat[] = ["DD-MM-YY", "DD-MM-YYYY", "YYYY-MM-DD"];

const emptyValidation: ValidationState = {
    master: { status: "idle", message: "Not validated yet." },
    transaction: { status: "idle", message: "Not validated yet." },
    mapping: { status: "idle", message: "Not validated yet." },
};

function pad(value: number) {
    return value.toString().padStart(2, "0");
}

function formatSampleDate(format: DateFormat) {
    const day = pad(SAMPLE_DATE.getDate());
    const month = pad(SAMPLE_DATE.getMonth() + 1);
    const year = SAMPLE_DATE.getFullYear().toString();

    if (format === "DD-MM-YY") {
        return `${day}-${month}-${year.slice(2)}`;
    }

    if (format === "DD-MM-YYYY") {
        return `${day}-${month}-${year}`;
    }

    return `${year}-${month}-${day}`;
}

function resolvePathTemplate(pathTemplate: string, dateFormat: DateFormat) {
    const month = pad(SAMPLE_DATE.getMonth() + 1);
    const year = SAMPLE_DATE.getFullYear().toString();

    return pathTemplate
        .replaceAll("{date}", formatSampleDate(dateFormat))
        .replaceAll("{month}", month)
        .replaceAll("{year}", year);
}

function getObjectKeys(value: unknown) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return [];
    }

    return Object.keys(value).filter((key) => key !== DATA_SOURCE_CONFIG_KEY);
}

function parseDataSourceJson(dataSource: string) {
    try {
        const parsed = JSON.parse(dataSource) as Record<string, unknown>;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

function deriveHeaders(dataSource: string, datasetId: DatasetId) {
    const parsed = parseDataSourceJson(dataSource);

    if (datasetId === "transaction") {
        const firstTransaction = Array.isArray(parsed.transactions) ? parsed.transactions[0] : null;
        const headers = getObjectKeys(firstTransaction);
        return headers.length ? headers : ["customer_id", "date", "description", "amount", "balance"];
    }

    const customerHeaders = getObjectKeys(parsed.customer);
    if (customerHeaders.length) {
        return customerHeaders;
    }

    const globalHeaders = getObjectKeys(parsed.globals);
    return globalHeaders.length ? globalHeaders : ["customer_id", "name", "account_number", "branch"];
}

function createDatasetConfig(datasetId: DatasetId, dataSource: string): CsvDatasetConfig {
    const label = datasetId === "master" ? "Master Data Source" : "Transaction Data Source";
    const filename = datasetId === "master" ? "master.csv" : "transactions.csv";
    const pathTemplate = `/storage/{date}/${filename}`;

    return {
        id: datasetId,
        label,
        fileType: "csv",
        pathType: "dynamic",
        pathTemplate,
        dateVariable: "date",
        dateFormat: "DD-MM-YY",
        resolvedSamplePath: resolvePathTemplate(pathTemplate, "DD-MM-YY"),
        detectedHeaders: deriveHeaders(dataSource, datasetId),
    };
}

function normalizeDatasetConfig(raw: unknown, datasetId: DatasetId, dataSource: string): CsvDatasetConfig {
    const fallback = createDatasetConfig(datasetId, dataSource);
    if (!raw || typeof raw !== "object") {
        return fallback;
    }

    const source = raw as Partial<CsvDatasetConfig>;
    const pathTemplate = typeof source.pathTemplate === "string" && source.pathTemplate.trim()
        ? source.pathTemplate
        : fallback.pathTemplate;
    const dateFormat = dateFormats.includes(source.dateFormat as DateFormat) ? source.dateFormat as DateFormat : fallback.dateFormat;

    return {
        ...fallback,
        fileType: source.fileType === "csv" ? "csv" : fallback.fileType,
        pathType: source.pathType === "static" || source.pathType === "dynamic" ? source.pathType : fallback.pathType,
        pathTemplate,
        dateFormat,
        resolvedSamplePath: resolvePathTemplate(pathTemplate, dateFormat),
        detectedHeaders: Array.isArray(source.detectedHeaders) && source.detectedHeaders.every((item) => typeof item === "string")
            ? source.detectedHeaders
            : fallback.detectedHeaders,
    };
}

export function extractDataSourceConfiguration(dataSource: string): TemplateDataSourceConfiguration {
    const parsed = parseDataSourceJson(dataSource);
    const rawConfig = parsed[DATA_SOURCE_CONFIG_KEY];

    if (!rawConfig || typeof rawConfig !== "object") {
        return {
            version: 1,
            sources: {
                master: createDatasetConfig("master", dataSource),
                transaction: createDatasetConfig("transaction", dataSource),
            },
            keyMapping: {
                masterPrimaryKey: "account_number",
                transactionForeignKey: "account_number",
            },
        };
    }

    const config = rawConfig as Partial<TemplateDataSourceConfiguration>;
    const keyMapping = config.keyMapping && typeof config.keyMapping === "object" ? config.keyMapping : undefined;

    return {
        version: 1,
        sources: {
            master: normalizeDatasetConfig(config.sources?.master, "master", dataSource),
            transaction: normalizeDatasetConfig(config.sources?.transaction, "transaction", dataSource),
        },
        keyMapping: {
            masterPrimaryKey: typeof keyMapping?.masterPrimaryKey === "string" ? keyMapping.masterPrimaryKey : "account_number",
            transactionForeignKey: typeof keyMapping?.transactionForeignKey === "string" ? keyMapping.transactionForeignKey : "account_number",
        },
        updatedAt: typeof config.updatedAt === "string" ? config.updatedAt : undefined,
    };
}

export function writeDataSourceConfiguration(dataSource: string, config: TemplateDataSourceConfiguration) {
    const parsed = parseDataSourceJson(dataSource);
    return JSON.stringify({ ...parsed, [DATA_SOURCE_CONFIG_KEY]: config }, null, 2);
}

function validateDataset(config: CsvDatasetConfig, dataSource: string): { validation: DatasetValidation; headers: string[] } {
    const path = config.pathTemplate.trim();
    const headers = deriveHeaders(dataSource, config.id);

    if (config.fileType !== "csv") {
        return { validation: { status: "invalid", message: "Only CSV file sources are active in this version." }, headers };
    }

    if (!path) {
        return { validation: { status: "invalid", message: "File path template is required." }, headers };
    }

    if (!resolvePathTemplate(path, config.dateFormat).toLowerCase().endsWith(".csv")) {
        return { validation: { status: "invalid", message: "Resolved path must point to a CSV file." }, headers };
    }

    if (path.toLowerCase().includes("missing")) {
        return { validation: { status: "invalid", message: "Sample file is marked as missing." }, headers };
    }

    if (!headers.length) {
        return { validation: { status: "invalid", message: "No headers could be detected from sample data." }, headers };
    }

    return {
        validation: { status: "valid", message: `Validated ${headers.length} CSV headers.` },
        headers,
    };
}

function validateMapping(config: TemplateDataSourceConfiguration): DatasetValidation {
    const masterKey = config.keyMapping.masterPrimaryKey;
    const transactionKey = config.keyMapping.transactionForeignKey;
    const masterHeaders = config.sources.master.detectedHeaders;
    const transactionHeaders = config.sources.transaction.detectedHeaders;

    if (!masterKey || !transactionKey) {
        return { status: "invalid", message: "Select both master primary key and transaction foreign key." };
    }

    if (!masterHeaders.includes(masterKey) || !transactionHeaders.includes(transactionKey)) {
        return { status: "invalid", message: "Selected keys must exist in detected headers." };
    }

    return { status: "valid", message: "Key mapping is compatible for dataset joins." };
}

function statusBadgeVariant(status: ValidationStatus) {
    if (status === "valid") {
        return "default" as const;
    }

    if (status === "invalid") {
        return "destructive" as const;
    }

    return "outline" as const;
}

function DatasetStatusBadge({ validation }: { validation: DatasetValidation }) {
    return (
        <Badge variant={statusBadgeVariant(validation.status)}>
            {validation.status === "valid" ? <HugeiconsIcon icon={CheckmarkCircle01Icon} data-icon="inline-start" /> : null}
            {validation.status === "invalid" ? <HugeiconsIcon icon={AlertCircleIcon} data-icon="inline-start" /> : null}
            {validation.status === "valid" ? "Valid" : validation.status === "invalid" ? "Needs attention" : "Pending"}
        </Badge>
    );
}

function HeaderBadges({ headers }: { headers: string[] }) {
    return (
        <div className="flex flex-wrap gap-2">
            {headers.map((header) => (
                <Badge key={header} variant="outline">
                    {header}
                </Badge>
            ))}
        </div>
    );
}

function DatasetForm({
    dataset,
    validation,
    readOnly,
    inputRef,
    onChange,
    onInsertVariable,
}: {
    dataset: CsvDatasetConfig;
    validation: DatasetValidation;
    readOnly: boolean;
    inputRef: React.RefObject<HTMLInputElement | null>;
    onChange: (next: CsvDatasetConfig) => void;
    onInsertVariable: (token: string) => void;
}) {
    const usesDate = dataset.pathTemplate.includes("{date}");

    return (
        <Card className="rounded-lg" size="sm">
            <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <CardTitle>{dataset.label}</CardTitle>
                        <CardDescription>Configure file resolution, variables, and detected CSV headers.</CardDescription>
                    </div>
                    <DatasetStatusBadge validation={validation} />
                </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                    <div className="flex flex-col gap-2">
                        <Label>File Type</Label>
                        <Select value={dataset.fileType} onValueChange={(value) => onChange({ ...dataset, fileType: value as FileType })} disabled={readOnly}>
                            <SelectTrigger className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="csv">CSV File</SelectItem>
                                    <SelectItem value="api" disabled>API Source</SelectItem>
                                    <SelectItem value="database" disabled>Database Source</SelectItem>
                                    <SelectItem value="s3" disabled>S3 / FTP Source</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label>Path Type</Label>
                        <ToggleGroup
                            type="single"
                            value={dataset.pathType}
                            onValueChange={(value) => value && onChange({ ...dataset, pathType: value as PathType })}
                            variant="outline"
                            size="sm"
                            className="w-fit"
                            disabled={readOnly}
                        >
                            <ToggleGroupItem value="static">Static Path</ToggleGroupItem>
                            <ToggleGroupItem value="dynamic">Dynamic Path</ToggleGroupItem>
                        </ToggleGroup>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor={`${dataset.id}-path`}>Path Template</Label>
                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                        <Input
                            ref={inputRef}
                            id={`${dataset.id}-path`}
                            value={dataset.pathTemplate}
                            disabled={readOnly}
                            onChange={(event) => onChange({
                                ...dataset,
                                pathTemplate: event.target.value,
                                resolvedSamplePath: resolvePathTemplate(event.target.value, dataset.dateFormat),
                            })}
                        />
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" type="button" disabled={readOnly}>
                                    Insert Variable
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuGroup>
                                    {variableOptions.map((item) => (
                                        <DropdownMenuItem key={item.token} onSelect={() => onInsertVariable(item.token)}>
                                            {item.label} <span className="ml-auto text-xs text-muted-foreground">{item.token}</span>
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                {usesDate ? (
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label>Date Variable</Label>
                            <Select value={dataset.dateVariable} disabled>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="date">date</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>Date Format</Label>
                            <Select
                                value={dataset.dateFormat}
                                disabled={readOnly}
                                onValueChange={(value) => {
                                    const dateFormat = value as DateFormat;
                                    onChange({
                                        ...dataset,
                                        dateFormat,
                                        resolvedSamplePath: resolvePathTemplate(dataset.pathTemplate, dateFormat),
                                    });
                                }}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {dateFormats.map((format) => (
                                            <SelectItem key={format} value={format}>{format}</SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                ) : null}

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="flex flex-col gap-2">
                        <Label>Resolved Sample Path</Label>
                        <div className="flex min-h-9 items-center rounded-4xl border bg-muted/40 px-3 font-mono text-sm text-primary">
                            {dataset.resolvedSamplePath}
                        </div>
                    </div>
                    <div className="flex items-end">
                        <Button type="button" variant="outline" disabled>
                            Browse Sample
                        </Button>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label>Detected Headers</Label>
                        <span className="text-xs text-muted-foreground">{validation.message}</span>
                    </div>
                    <HeaderBadges headers={dataset.detectedHeaders} />
                </div>
            </CardContent>
        </Card>
    );
}

function SummaryCard({ title, rows, headers }: { title: string; rows: Array<[string, string]>; headers?: string[] }) {
    return (
        <Card className="rounded-lg" size="sm">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <div className="grid gap-3 text-sm">
                    {rows.map(([label, value]) => (
                        <div key={label} className="grid gap-1 sm:grid-cols-[160px_1fr]">
                            <span className="text-muted-foreground">{label}</span>
                            <span className="break-all font-medium text-foreground">{value}</span>
                        </div>
                    ))}
                </div>
                {headers ? <HeaderBadges headers={headers} /> : null}
            </CardContent>
        </Card>
    );
}

export function DataSourceConfigurationPanel({
    dataSource,
    readOnly,
    isSaving,
    onSaveConfiguration,
}: DataSourceConfigurationPanelProps) {
    const [activeStep, setActiveStep] = useState<WizardStepId>("master");
    const [config, setConfig] = useState(() => extractDataSourceConfiguration(dataSource));
    const [validation, setValidation] = useState<ValidationState>(emptyValidation);
    const [localMessage, setLocalMessage] = useState<string | null>(null);
    const masterInputRef = useRef<HTMLInputElement | null>(null);
    const transactionInputRef = useRef<HTMLInputElement | null>(null);

    const currentStepIndex = wizardSteps.findIndex((step) => step.id === activeStep);

    const updateDataset = (datasetId: DatasetId, nextDataset: CsvDatasetConfig) => {
        setConfig((current) => ({
            ...current,
            sources: {
                ...current.sources,
                [datasetId]: {
                    ...nextDataset,
                    resolvedSamplePath: resolvePathTemplate(nextDataset.pathTemplate, nextDataset.dateFormat),
                },
            },
        }));
        setValidation((current) => ({ ...current, [datasetId]: { status: "idle", message: "Not validated yet." } }));
    };

    const validateDatasetStep = (datasetId: DatasetId) => {
        const result = validateDataset(config.sources[datasetId], dataSource);
        setConfig((current) => ({
            ...current,
            sources: {
                ...current.sources,
                [datasetId]: {
                    ...current.sources[datasetId],
                    detectedHeaders: result.headers,
                    resolvedSamplePath: resolvePathTemplate(current.sources[datasetId].pathTemplate, current.sources[datasetId].dateFormat),
                },
            },
        }));
        setValidation((current) => ({ ...current, [datasetId]: result.validation }));
        return result.validation.status === "valid";
    };

    const validateMappingStep = () => {
        const result = validateMapping(config);
        setValidation((current) => ({ ...current, mapping: result }));
        return result.status === "valid";
    };

    const validateActiveStep = () => {
        if (activeStep === "master") {
            return validateDatasetStep("master");
        }

        if (activeStep === "transaction") {
            return validateDatasetStep("transaction");
        }

        if (activeStep === "mapping") {
            return validateMappingStep();
        }

        const masterValid = validateDatasetStep("master");
        const transactionValid = validateDatasetStep("transaction");
        const mappingValid = validateMappingStep();
        return masterValid && transactionValid && mappingValid;
    };

    const validateAllSteps = () => {
        const masterResult = validateDataset(config.sources.master, dataSource);
        const transactionResult = validateDataset(config.sources.transaction, dataSource);
        const nextConfig = {
            ...config,
            sources: {
                master: {
                    ...config.sources.master,
                    detectedHeaders: masterResult.headers,
                    resolvedSamplePath: resolvePathTemplate(config.sources.master.pathTemplate, config.sources.master.dateFormat),
                },
                transaction: {
                    ...config.sources.transaction,
                    detectedHeaders: transactionResult.headers,
                    resolvedSamplePath: resolvePathTemplate(config.sources.transaction.pathTemplate, config.sources.transaction.dateFormat),
                },
            },
        };
        const mappingResult = validateMapping(nextConfig);

        setConfig(nextConfig);
        setValidation({
            master: masterResult.validation,
            transaction: transactionResult.validation,
            mapping: mappingResult,
        });

        return masterResult.validation.status === "valid"
            && transactionResult.validation.status === "valid"
            && mappingResult.status === "valid";
    };

    const goNext = () => {
        setLocalMessage(null);
        if (!validateActiveStep()) {
            setLocalMessage("Resolve the highlighted validation issue before continuing.");
            return;
        }

        const nextStep = wizardSteps[Math.min(currentStepIndex + 1, wizardSteps.length - 1)];
        setActiveStep(nextStep.id);
    };

    const goBack = () => {
        setLocalMessage(null);
        const previousStep = wizardSteps[Math.max(currentStepIndex - 1, 0)];
        setActiveStep(previousStep.id);
    };

    const insertVariable = (datasetId: DatasetId, token: string) => {
        const input = datasetId === "master" ? masterInputRef.current : transactionInputRef.current;
        const dataset = config.sources[datasetId];
        const start = input?.selectionStart ?? dataset.pathTemplate.length;
        const end = input?.selectionEnd ?? dataset.pathTemplate.length;
        const pathTemplate = `${dataset.pathTemplate.slice(0, start)}${token}${dataset.pathTemplate.slice(end)}`;
        updateDataset(datasetId, {
            ...dataset,
            pathType: "dynamic",
            pathTemplate,
            resolvedSamplePath: resolvePathTemplate(pathTemplate, dataset.dateFormat),
        });

        window.requestAnimationFrame(() => {
            input?.focus();
            input?.setSelectionRange(start + token.length, start + token.length);
        });
    };

    const saveConfiguration = async () => {
        setLocalMessage(null);
        const isValid = validateAllSteps();
        if (!isValid) {
            setLocalMessage("Validate all datasource settings before saving.");
            return;
        }

        const nextConfig: TemplateDataSourceConfiguration = {
            ...config,
            updatedAt: new Date().toISOString(),
        };
        const saved = await onSaveConfiguration(writeDataSourceConfiguration(dataSource, nextConfig));
        if (saved) {
            setConfig(nextConfig);
            setLocalMessage("Data source configuration saved.");
        }
    };

    const masterHeaders = config.sources.master.detectedHeaders;
    const transactionHeaders = config.sources.transaction.detectedHeaders;
    const canSave = !readOnly && !isSaving;

    const renderStepContent = () => {
        if (activeStep === "master") {
            return (
                <DatasetForm
                    dataset={config.sources.master}
                    validation={validation.master}
                    readOnly={readOnly}
                    inputRef={masterInputRef}
                    onChange={(next) => updateDataset("master", next)}
                    onInsertVariable={(token) => insertVariable("master", token)}
                />
            );
        }

        if (activeStep === "transaction") {
            return (
                <DatasetForm
                    dataset={config.sources.transaction}
                    validation={validation.transaction}
                    readOnly={readOnly}
                    inputRef={transactionInputRef}
                    onChange={(next) => updateDataset("transaction", next)}
                    onInsertVariable={(token) => insertVariable("transaction", token)}
                />
            );
        }

        if (activeStep === "mapping") {
            return (
                <Card className="rounded-lg" size="sm">
                    <CardHeader className="border-b">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <CardTitle>Key Mapping</CardTitle>
                                <CardDescription>Connect the master dataset to transaction rows for statement generation.</CardDescription>
                            </div>
                            <DatasetStatusBadge validation={validation.mapping} />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-6">
                        <div className="grid items-end gap-4 lg:grid-cols-[1fr_auto_1fr]">
                            <div className="flex flex-col gap-2">
                                <Label>Master Primary Key</Label>
                                <Select
                                    value={config.keyMapping.masterPrimaryKey}
                                    disabled={readOnly}
                                    onValueChange={(value) => {
                                        setConfig((current) => ({
                                            ...current,
                                            keyMapping: { ...current.keyMapping, masterPrimaryKey: value },
                                        }));
                                        setValidation((current) => ({ ...current, mapping: { status: "idle", message: "Not validated yet." } }));
                                    }}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select master key" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            {masterHeaders.map((header) => (
                                                <SelectItem key={header} value={header}>{header}</SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex h-9 items-center justify-center text-muted-foreground">
                                <HugeiconsIcon icon={ArrowRight01Icon} />
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label>Transaction Foreign Key</Label>
                                <Select
                                    value={config.keyMapping.transactionForeignKey}
                                    disabled={readOnly}
                                    onValueChange={(value) => {
                                        setConfig((current) => ({
                                            ...current,
                                            keyMapping: { ...current.keyMapping, transactionForeignKey: value },
                                        }));
                                        setValidation((current) => ({ ...current, mapping: { status: "idle", message: "Not validated yet." } }));
                                    }}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select transaction key" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            {transactionHeaders.map((header) => (
                                                <SelectItem key={header} value={header}>{header}</SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                            <span className="font-medium">master.{config.keyMapping.masterPrimaryKey || "primary_key"}</span>
                            <span className="px-2 text-muted-foreground">maps to</span>
                            <span className="font-medium">transaction.{config.keyMapping.transactionForeignKey || "foreign_key"}</span>
                        </div>
                    </CardContent>
                </Card>
            );
        }

        return (
            <div className="grid gap-4 xl:grid-cols-2">
                <SummaryCard
                    title="Master Dataset"
                    rows={[
                        ["File type", "CSV File"],
                        ["Path type", config.sources.master.pathType],
                        ["Path template", config.sources.master.pathTemplate],
                        ["Resolved path", config.sources.master.resolvedSamplePath],
                        ["Date format", config.sources.master.pathTemplate.includes("{date}") ? config.sources.master.dateFormat : "Not used"],
                    ]}
                    headers={masterHeaders}
                />
                <SummaryCard
                    title="Transaction Dataset"
                    rows={[
                        ["File type", "CSV File"],
                        ["Path type", config.sources.transaction.pathType],
                        ["Path template", config.sources.transaction.pathTemplate],
                        ["Resolved path", config.sources.transaction.resolvedSamplePath],
                        ["Date format", config.sources.transaction.pathTemplate.includes("{date}") ? config.sources.transaction.dateFormat : "Not used"],
                    ]}
                    headers={transactionHeaders}
                />
                <SummaryCard
                    title="Dataset Relationship"
                    rows={[
                        ["Master primary key", `master.${config.keyMapping.masterPrimaryKey || "-"}`],
                        ["Transaction foreign key", `transaction.${config.keyMapping.transactionForeignKey || "-"}`],
                        ["Validation", validation.mapping.status === "valid" ? validation.mapping.message : "Pending validation"],
                    ]}
                />
            </div>
        );
    };

    return (
        <section className="flex h-full min-h-0 flex-col bg-background">
            <div className="shrink-0 border-b px-6 py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-sm font-medium text-primary">
                            <HugeiconsIcon icon={Database01Icon} />
                            Data Source Configuration
                        </div>
                        <h1 className="text-2xl font-semibold text-foreground">Data Source Configuration</h1>
                        <p className="text-sm text-muted-foreground">Configure the data files and key relationships used by this template.</p>
                    </div>
                    <Button type="button" onClick={saveConfiguration} disabled={!canSave}>
                        <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                        {isSaving ? "Saving..." : "Save Configuration"}
                    </Button>
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-6">
                <div className="mx-auto flex max-w-7xl flex-col gap-5">
                    <Card className="rounded-lg" size="sm">
                        <CardContent className="pt-0">
                            <div className="grid gap-3 lg:grid-cols-4">
                                {wizardSteps.map((step, index) => {
                                    const isActive = step.id === activeStep;
                                    const isComplete = index < currentStepIndex;
                                    return (
                                        <button
                                            key={step.id}
                                            type="button"
                                            onClick={() => setActiveStep(step.id)}
                                            className={cn(
                                                "flex min-h-18 items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors",
                                                isActive && "border-primary bg-primary/10",
                                                !isActive && "bg-background hover:bg-muted/40"
                                            )}
                                        >
                                            <span className={cn(
                                                "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                                                isActive && "border-primary bg-primary text-primary-foreground",
                                                isComplete && !isActive && "border-primary text-primary"
                                            )}>
                                                {isComplete ? <HugeiconsIcon icon={CheckmarkCircle01Icon} /> : index + 1}
                                            </span>
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium text-foreground">{step.title}</span>
                                                <span className="block truncate text-xs text-muted-foreground">{step.description}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    {localMessage ? (
                        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                            <HugeiconsIcon icon={FileValidationIcon} />
                            {localMessage}
                        </div>
                    ) : null}

                    {renderStepContent()}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <HugeiconsIcon icon={Calendar01Icon} />
                            Preview date: {formatSampleDate("DD-MM-YY")}
                        </div>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" onClick={goBack} disabled={currentStepIndex === 0}>
                                Back
                            </Button>
                            {activeStep !== "review" ? (
                                <Button type="button" onClick={goNext}>
                                    Next <HugeiconsIcon icon={ArrowRight01Icon} data-icon="inline-end" />
                                </Button>
                            ) : (
                                <Button type="button" onClick={saveConfiguration} disabled={!canSave}>
                                    <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                                    {isSaving ? "Saving..." : "Confirm & Save"}
                                </Button>
                            )}
                        </div>
                    </div>

                    <Separator />
                    <p className="text-xs text-muted-foreground">
                        Runtime execution will resolve these paths, check file access, validate CSV structure, and log missing files for operational review.
                    </p>
                </div>
            </div>
        </section>
    );
}