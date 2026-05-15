import type { SelectedFile } from '@/lib/files/file-browser-service';

export const DATA_SOURCE_CONFIG_KEY = '__dataSourceConfiguration';

export type WizardStepId = 'sourceType' | 'master' | 'transaction' | 'mapping' | 'review';
export type DatasetId = 'master' | 'transaction';
export type DataSourceType = 'csv' | 'text' | 'api';
export type PathType = 'static' | 'dynamic';
export type DateFormat = 'DD-MM-YY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
export type ValidationStatus = 'idle' | 'valid' | 'invalid';

export type PathSegmentConfig = {
    id: string;
    currentValue: string;
    isDynamic: boolean;
    parameterName: string;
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

export type DatasetValidation = {
    status: ValidationStatus;
    message: string;
};

export type ValidationState = Record<DatasetId | 'mapping' | 'sourceType', DatasetValidation>;

export type DataSourceConfigurationPanelProps = {
    dataSource: string;
    readOnly: boolean;
    isSaving: boolean;
    onSaveConfiguration: (nextDataSource: string) => Promise<boolean>;
};

export type DatasetSelection = {
    selectedFile: SelectedFile;
    headers: string[];
};
