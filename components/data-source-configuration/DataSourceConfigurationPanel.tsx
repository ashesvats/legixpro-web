'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    ArrowRight01Icon,
    Calendar01Icon,
    CheckmarkCircle01Icon,
    Database01Icon,
    FileValidationIcon,
    FloppyDiskIcon,
} from '@hugeicons/core-free-icons';
import { useFiles } from '@/hooks/useFiles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { DatasetSourceStep } from '@/components/data-source-configuration/DatasetSourceStep';
import { KeyMappingStep } from '@/components/data-source-configuration/KeyMappingStep';
import { ReviewStep } from '@/components/data-source-configuration/ReviewStep';
import { SourceTypeStep } from '@/components/data-source-configuration/SourceTypeStep';
import {
    deriveHeaders,
    emptyValidation,
    extractDataSourceConfiguration,
    formatSampleDate,
    resolvePathTemplate,
    wizardSteps,
    writeDataSourceConfiguration,
} from '@/components/data-source-configuration/data-source-configuration.utils';
import type {
    CsvDatasetConfig,
    DataSourceConfigurationPanelProps,
    DatasetId,
    DatasetValidation,
    TemplateDataSourceConfiguration,
    ValidationState,
    WizardStepId,
} from '@/components/data-source-configuration/data-source-configuration.types';

function validateMapping(config: TemplateDataSourceConfiguration): DatasetValidation {
    const masterKey = config.keyMapping.masterPrimaryKey;
    const transactionKey = config.keyMapping.transactionForeignKey;
    const masterHeaders = config.sources.master.detectedHeaders;
    const transactionHeaders = config.sources.transaction.detectedHeaders;

    if (!masterKey || !transactionKey) {
        return { status: 'invalid', message: 'Select both master primary key and transaction foreign key.' };
    }

    if (!masterHeaders.includes(masterKey) || !transactionHeaders.includes(transactionKey)) {
        return { status: 'invalid', message: 'Selected keys must exist in detected headers.' };
    }

    return { status: 'valid', message: 'Key mapping is compatible for dataset joins.' };
}

function datasetHeaders(dataset: CsvDatasetConfig, dataSource: string) {
    return dataset.detectedHeaders.length > 0 ? dataset.detectedHeaders : deriveHeaders(dataSource, dataset.id);
}

export function DataSourceConfigurationPanel({
    dataSource,
    readOnly,
    isSaving,
    onSaveConfiguration,
}: DataSourceConfigurationPanelProps) {
    const { checkPathExists, isCheckingPath } = useFiles();
    const [activeStep, setActiveStep] = useState<WizardStepId>('sourceType');
    const [config, setConfig] = useState(() => extractDataSourceConfiguration(dataSource));
    const [validation, setValidation] = useState<ValidationState>(emptyValidation);
    const [localMessage, setLocalMessage] = useState<string | null>(null);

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
        setValidation((current) => ({ ...current, [datasetId]: { status: 'idle', message: 'Validate the resolved CSV path.' } }));
    };

    const updateConfig = (nextConfig: TemplateDataSourceConfiguration) => {
        setConfig(nextConfig);
        setValidation((current) => ({ ...current, mapping: { status: 'idle', message: 'Not validated yet.' } }));
    };

    const validateDatasetStep = async (datasetId: DatasetId) => {
        const dataset = config.sources[datasetId];
        const resolvedPath = resolvePathTemplate(dataset.pathTemplate, dataset.dateFormat).trim();
        const headers = datasetHeaders(dataset, dataSource);

        let result: DatasetValidation;
        if (config.sourceType !== 'csv') {
            result = { status: 'invalid', message: 'Only CSV data sources are active in this version.' };
        } else if (!dataset.sampleFilePath) {
            result = { status: 'invalid', message: 'Select a representative CSV sample before configuring dynamic segments.' };
        } else if (!resolvedPath) {
            result = { status: 'invalid', message: 'Resolved file path is required.' };
        } else if (!resolvedPath.toLowerCase().endsWith('.csv')) {
            result = { status: 'invalid', message: 'Resolved path must point to a CSV file.' };
        } else if (headers.length === 0) {
            result = { status: 'invalid', message: 'No headers could be detected from the selected CSV sample.' };
        } else {
            const existsResult = await checkPathExists(resolvedPath, 'FILE');
            result = existsResult.exists
                ? { status: 'valid', message: `Resolved file exists and ${headers.length} CSV headers are ready.` }
                : { status: 'invalid', message: existsResult.error ?? 'Resolved path does not exist. Select a file with the correct path.' };
        }

        setConfig((current) => ({
            ...current,
            sources: {
                ...current.sources,
                [datasetId]: {
                    ...current.sources[datasetId],
                    detectedHeaders: headers,
                    resolvedSamplePath: resolvedPath,
                },
            },
        }));
        setValidation((current) => ({ ...current, [datasetId]: result }));
        return result.status === 'valid';
    };

    const validateMappingStep = () => {
        const result = validateMapping(config);
        setValidation((current) => ({ ...current, mapping: result }));
        return result.status === 'valid';
    };

    const validateActiveStep = async () => {
        if (activeStep === 'sourceType') {
            const result: DatasetValidation = config.sourceType === 'csv'
                ? { status: 'valid', message: 'CSV source is selected.' }
                : { status: 'invalid', message: 'Text and API sources are not active yet.' };
            setValidation((current) => ({ ...current, sourceType: result }));
            return result.status === 'valid';
        }

        if (activeStep === 'master') {
            return validateDatasetStep('master');
        }

        if (activeStep === 'transaction') {
            return validateDatasetStep('transaction');
        }

        if (activeStep === 'mapping') {
            return validateMappingStep();
        }

        const masterValid = await validateDatasetStep('master');
        const transactionValid = await validateDatasetStep('transaction');
        const mappingValid = validateMappingStep();
        return masterValid && transactionValid && mappingValid;
    };

    const validateAllSteps = async () => {
        const sourceTypeResult: DatasetValidation = config.sourceType === 'csv'
            ? { status: 'valid', message: 'CSV source is selected.' }
            : { status: 'invalid', message: 'Text and API sources are not active yet.' };
        setValidation((current) => ({ ...current, sourceType: sourceTypeResult }));

        if (sourceTypeResult.status !== 'valid') {
            return false;
        }

        const masterValid = await validateDatasetStep('master');
        const transactionValid = await validateDatasetStep('transaction');
        const mappingValid = validateMappingStep();
        return masterValid && transactionValid && mappingValid;
    };

    const goNext = async () => {
        setLocalMessage(null);
        if (!(await validateActiveStep())) {
            const message = 'Resolve the highlighted validation issue before continuing.';
            setLocalMessage(message);
            toast.error('Data source validation failed', { description: message });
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

    const saveConfiguration = async () => {
        setLocalMessage(null);
        const isValid = await validateAllSteps();
        if (!isValid) {
            const message = 'Validate all datasource settings before saving.';
            setLocalMessage(message);
            toast.error('Configuration not saved', { description: message });
            return;
        }

        const nextConfig: TemplateDataSourceConfiguration = {
            ...config,
            updatedAt: new Date().toISOString(),
        };
        const saved = await onSaveConfiguration(writeDataSourceConfiguration(dataSource, nextConfig));
        if (saved) {
            setConfig(nextConfig);
            const message = 'Data source configuration saved.';
            setLocalMessage(message);
            toast.success('Configuration saved', { description: message });
        }
    };

    const canSave = !readOnly && !isSaving && !isCheckingPath;

    const renderStepContent = () => {
        if (activeStep === 'sourceType') {
            return (
                <SourceTypeStep
                    value={config.sourceType}
                    readOnly={readOnly}
                    onChange={(sourceType) => {
                        setConfig((current) => ({ ...current, sourceType }));
                        setValidation((current) => ({ ...current, sourceType: { status: 'idle', message: 'Validate the selected source type.' } }));
                    }}
                />
            );
        }

        if (activeStep === 'master') {
            return (
                <DatasetSourceStep
                    dataset={config.sources.master}
                    validation={validation.master}
                    readOnly={readOnly}
                    onChange={(next) => updateDataset('master', next)}
                />
            );
        }

        if (activeStep === 'transaction') {
            return (
                <DatasetSourceStep
                    dataset={config.sources.transaction}
                    validation={validation.transaction}
                    readOnly={readOnly}
                    onChange={(next) => updateDataset('transaction', next)}
                />
            );
        }

        if (activeStep === 'mapping') {
            return (
                <KeyMappingStep
                    config={config}
                    validation={validation.mapping}
                    readOnly={readOnly}
                    onChange={updateConfig}
                />
            );
        }

        return <ReviewStep config={config} validation={validation} />;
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
                        <p className="text-sm text-muted-foreground">Choose a source type, validate sample files, and map dataset keys.</p>
                    </div>
                    <Button type="button" onClick={saveConfiguration} disabled={!canSave}>
                        <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                        {isSaving || isCheckingPath ? 'Saving...' : 'Save Configuration'}
                    </Button>
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-6">
                <div className="mx-auto flex max-w-7xl flex-col gap-5">
                    <Card className="rounded-lg" size="sm">
                        <CardContent className="pt-0">
                            <div className="grid gap-3 lg:grid-cols-5">
                                {wizardSteps.map((step, index) => {
                                    const isActive = step.id === activeStep;
                                    const isComplete = index < currentStepIndex;
                                    return (
                                        <button
                                            key={step.id}
                                            type="button"
                                            onClick={() => setActiveStep(step.id)}
                                            className={cn(
                                                'flex min-h-18 items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors',
                                                isActive && 'border-primary bg-primary/10',
                                                !isActive && 'bg-background hover:bg-muted/40',
                                            )}
                                        >
                                            <span className={cn(
                                                'flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                                                isActive && 'border-primary bg-primary text-primary-foreground',
                                                isComplete && !isActive && 'border-primary text-primary',
                                            )}>
                                                {isComplete ? <HugeiconsIcon icon={CheckmarkCircle01Icon} /> : index + 1}
                                            </span>
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-medium text-foreground">{step.title}</span>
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
                            Preview date: {formatSampleDate('DD-MM-YY')}
                        </div>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" onClick={goBack} disabled={currentStepIndex === 0 || isCheckingPath}>
                                Back
                            </Button>
                            {activeStep !== 'review' ? (
                                <Button type="button" onClick={goNext} disabled={isCheckingPath}>
                                    Next <HugeiconsIcon icon={ArrowRight01Icon} data-icon="inline-end" />
                                </Button>
                            ) : (
                                <Button type="button" onClick={saveConfiguration} disabled={!canSave}>
                                    <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                                    {isSaving || isCheckingPath ? 'Saving...' : 'Confirm & Save'}
                                </Button>
                            )}
                        </div>
                    </div>

                    <Separator />
                    <p className="text-xs text-muted-foreground">
                        Runtime execution will resolve the saved path template, verify catalog access, parse CSV files with the configured options, and log operational errors server-side.
                    </p>
                </div>
            </div>
        </section>
    );
}
