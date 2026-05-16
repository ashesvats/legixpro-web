export const DATA_SOURCE_CONFIG_KEY = '__dataSourceConfiguration';
export const DATA_SOURCE_PREVIEW_KEY = '__dataSourcePreview';

export type WizardStepId = 'sourceType' | 'master' | 'transaction' | 'mapping' | 'review';
export type DatasetId = 'master' | 'transaction';
export type DataSourceType = 'csv' | 'text' | 'api';
export type PathType = 'static' | 'dynamic';
export type DateFormat = 'DD-MM-YY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
export type DatePathPattern = 'YYYY-MM-DD' | 'YYYYMMDD' | 'MM-DD' | 'MMDD' | 'DD-MM-YYYY' | 'DD-MM-YY';
export type ValidationStatus = 'idle' | 'valid' | 'invalid';

export type PathSegmentConfig = {
    id: string;
    currentValue: string;
    isDynamic: boolean;
    parameterName: string;
    pattern?: DatePathPattern;
};

export type CsvParsingConfig = {
    delimiter: string;
    textQualifier: string;
    escapeCharacter: string;
};

export type CsvDatasetConfig = {
    id: DatasetId;
    label: string;
    fileType: 'csv';
    pathType: PathType;
    sampleFileNodeId: string;
    sampleFileName: string;
    sampleFilePath: string;
    pathTemplate: string;
    pathSegments: PathSegmentConfig[];
    dateVariable: 'date';
    dateFormat: DateFormat;
    resolvedSamplePath: string;
    detectedHeaders: string[];
    csv: CsvParsingConfig;
};

export type TemplateDataSourceConfiguration = {
    version: 1;
    sourceType: DataSourceType;
    sources: Record<DatasetId, CsvDatasetConfig>;
    keyMapping: {
        masterPrimaryKey: string;
        transactionForeignKey: string;
    };
    updatedAt?: string;
};

export type DataSourcePreviewScope = 'master' | 'transactions';

export type DataSourceValidatedFields = Record<DataSourcePreviewScope, string[]>;

export type MaterializedDataSourcePreview = {
    version: 1;
    previewData: Record<string, unknown>;
    validatedFields: DataSourceValidatedFields;
    sourceFingerprint: string;
    materializedAt: string;
};

export type DatasetValidation = {
    status: ValidationStatus;
    message: string;
};

export type ValidationState = Record<DatasetId | 'mapping' | 'sourceType', DatasetValidation>;

export type DataSourceConfigurationPanelProps = {
    dataSource: string;
    readOnly: boolean;
    isSaving: boolean;
    primaryActionLabel?: string;
    savingActionLabel?: string;
    successMessage?: string;
    onSaveConfiguration: (nextDataSource: string) => Promise<boolean>;
};

