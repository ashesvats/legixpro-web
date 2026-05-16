import { isValid, parse as parseDate } from 'date-fns';
import type {
    CsvDatasetConfig,
    CsvParsingConfig,
    DataSourceType,
    DataSourceValidatedFields,
    DatasetId,
    DateFormat,
    DatePathPattern,
    MaterializedDataSourcePreview,
    PathSegmentConfig,
    TemplateDataSourceConfiguration,
} from '@/components/data-source-configuration/data-source-configuration.types';
import {
    DATA_SOURCE_CONFIG_KEY,
    DATA_SOURCE_PREVIEW_KEY,
} from '@/components/data-source-configuration/data-source-configuration.types';

export const SAMPLE_DATE = new Date(2026, 4, 15);

export const wizardSteps: Array<{ id: 'sourceType' | 'master' | 'transaction' | 'mapping' | 'review'; title: string; description: string }> = [
    { id: 'sourceType', title: 'Source Type', description: 'Choose how data arrives' },
    { id: 'master', title: 'Master Data', description: 'Select sample and configure path' },
    { id: 'transaction', title: 'Transaction Data Source', description: 'Select sample and configure path' },
    { id: 'mapping', title: 'Key Mapping', description: 'Map primary and foreign keys' },
    { id: 'review', title: 'Review & Save', description: 'Review all settings' },
];

export const dateFormats: DateFormat[] = ['DD-MM-YY', 'DD-MM-YYYY', 'YYYY-MM-DD'];

export const DATE_PATH_PATTERNS: Array<{ label: DatePathPattern; value: DatePathPattern; dateFnsFormat: string; expression: RegExp }> = [
    { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD', dateFnsFormat: 'yyyy-MM-dd', expression: /^\d{4}-\d{2}-\d{2}$/ },
    { label: 'YYYYMMDD', value: 'YYYYMMDD', dateFnsFormat: 'yyyyMMdd', expression: /^\d{8}$/ },
    { label: 'MM-DD', value: 'MM-DD', dateFnsFormat: 'MM-dd', expression: /^\d{2}-\d{2}$/ },
    { label: 'MMDD', value: 'MMDD', dateFnsFormat: 'MMdd', expression: /^\d{4}$/ },
    { label: 'DD-MM-YYYY', value: 'DD-MM-YYYY', dateFnsFormat: 'dd-MM-yyyy', expression: /^\d{2}-\d{2}-\d{4}$/ },
    { label: 'DD-MM-YY', value: 'DD-MM-YY', dateFnsFormat: 'dd-MM-yy', expression: /^\d{2}-\d{2}-\d{2}$/ },
];

export const defaultCsvConfig: CsvParsingConfig = {
    delimiter: ',',
    textQualifier: '"',
    escapeCharacter: '"',
};

export const commonDelimiters = [
    { label: 'Comma', value: ',' },
    { label: 'Semicolon', value: ';' },
    { label: 'Tab', value: '\t' },
    { label: 'Pipe', value: '|' },
    { label: 'Custom', value: 'custom' },
];

export const emptyValidation = {
    sourceType: { status: 'valid', message: 'CSV source is selected.' },
    master: { status: 'idle', message: 'Select a CSV sample file.' },
    transaction: { status: 'idle', message: 'Select a CSV sample file.' },
    mapping: { status: 'idle', message: 'Not validated yet.' },
} as const;

const reservedDataSourceKeys = new Set([DATA_SOURCE_CONFIG_KEY, DATA_SOURCE_PREVIEW_KEY]);

function pad(value: number) {
    return value.toString().padStart(2, '0');
}

export function formatSampleDate(format: DateFormat) {
    const day = pad(SAMPLE_DATE.getDate());
    const month = pad(SAMPLE_DATE.getMonth() + 1);
    const year = SAMPLE_DATE.getFullYear().toString();

    if (format === 'DD-MM-YY') {
        return `${day}-${month}-${year.slice(2)}`;
    }

    if (format === 'DD-MM-YYYY') {
        return `${day}-${month}-${year}`;
    }

    return `${year}-${month}-${day}`;
}

export function resolvePathTemplate(pathTemplate: string, dateFormat: DateFormat) {
    const month = pad(SAMPLE_DATE.getMonth() + 1);
    const year = SAMPLE_DATE.getFullYear().toString();

    return pathTemplate
        .replaceAll('{date}', formatSampleDate(dateFormat))
        .replaceAll('{month}', month)
        .replaceAll('{year}', year);
}

function sanitizeParameterName(value: string, fallback: string) {
    const normalized = value
        .trim()
        .toLowerCase()
        .replaceAll(/[^a-z0-9_]+/g, '_')
        .replaceAll(/^_+|_+$/g, '');

    return normalized || fallback;
}

function detectDatePathPattern(segment: string): DatePathPattern | undefined {
    const cleanSegment = segment.trim().replaceAll(/^\/+|\/+$/g, '');

    for (const pattern of DATE_PATH_PATTERNS) {
        if (!pattern.expression.test(cleanSegment)) {
            continue;
        }

        const parsedDate = parseDate(cleanSegment, pattern.dateFnsFormat, SAMPLE_DATE);
        if (isValid(parsedDate)) {
            return pattern.value;
        }
    }

    return undefined;
}

export function splitPathSegments(path: string): PathSegmentConfig[] {
    const trimmedPath = path.trim();
    const hasLeadingSlash = trimmedPath.startsWith('/');
    const rawSegments = trimmedPath.split('/').filter((segment) => segment.length > 0);

    return rawSegments.map((segment, index) => {
        const tokenMatch = segment.match(/^\{(.+)\}$/);
        const currentValue = tokenMatch ? segment : segment;
        const labelIndex = index + 1;
        const detectedPattern = tokenMatch ? undefined : detectDatePathPattern(currentValue);

        return {
            id: `segment-${labelIndex}-${currentValue || 'empty'}`,
            currentValue: index === 0 && hasLeadingSlash ? `/${currentValue}` : currentValue,
            isDynamic: Boolean(tokenMatch) || Boolean(detectedPattern),
            parameterName: tokenMatch ? sanitizeParameterName(tokenMatch[1] ?? '', `segment_${labelIndex}`) : detectedPattern ?? '',
            pattern: detectedPattern,
        };
    });
}

export function buildPathTemplateFromSegments(segments: PathSegmentConfig[]) {
    const values = segments
        .map((segment, index) => {
            const cleanedValue = segment.currentValue.trim().replaceAll(/^\/+|\/+$/g, '');
            const placeholder = segment.pattern ?? sanitizeParameterName(segment.parameterName, `segment_${index + 1}`);
            const value = segment.isDynamic ? `{${placeholder}}` : cleanedValue;
            return index === 0 && segment.currentValue.trim().startsWith('/') ? `/${value}` : value;
        })
        .filter((value) => value.length > 0 && value !== '/');

    return values.join('/').replaceAll(/\/+/g, '/');
}

export function resolvePathFromSegments(segments: PathSegmentConfig[]) {
    const values = segments
        .map((segment, index) => {
            const cleanedValue = segment.currentValue.trim().replaceAll(/^\/+|\/+$/g, '');
            return index === 0 && segment.currentValue.trim().startsWith('/') ? `/${cleanedValue}` : cleanedValue;
        })
        .filter((value) => value.length > 0 && value !== '/');

    return values.join('/').replaceAll(/\/+/g, '/');
}

function getObjectKeys(value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return [];
    }

    return Object.keys(value).filter((key) => !reservedDataSourceKeys.has(key));
}

export function parseDataSourceJson(dataSource: string) {
    try {
        const parsed = JSON.parse(dataSource) as Record<string, unknown>;
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

export function stripReservedDataSourceKeys(value: Record<string, unknown>) {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !reservedDataSourceKeys.has(key)));
}

function parseValidatedFields(value: unknown): DataSourceValidatedFields | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return undefined;
    }

    const source = value as Partial<DataSourceValidatedFields>;
    const master = Array.isArray(source.master) ? source.master.filter((item): item is string => typeof item === 'string') : [];
    const transactions = Array.isArray(source.transactions)
        ? source.transactions.filter((item): item is string => typeof item === 'string')
        : [];

    if (master.length === 0 && transactions.length === 0) {
        return undefined;
    }

    return {
        master,
        transactions,
    };
}

export function extractMaterializedDataSourcePreview(dataSource: string): MaterializedDataSourcePreview | undefined {
    const parsed = parseDataSourceJson(dataSource);
    const rawPreview = parsed[DATA_SOURCE_PREVIEW_KEY];

    if (!rawPreview || typeof rawPreview !== 'object' || Array.isArray(rawPreview)) {
        return undefined;
    }

    const source = rawPreview as Partial<MaterializedDataSourcePreview>;
    const previewData = source.previewData && typeof source.previewData === 'object' && !Array.isArray(source.previewData)
        ? stripReservedDataSourceKeys(source.previewData as Record<string, unknown>)
        : undefined;
    const validatedFields = parseValidatedFields(source.validatedFields);

    if (!previewData || !validatedFields) {
        return undefined;
    }

    return {
        version: 1,
        previewData,
        validatedFields,
        sourceFingerprint: typeof source.sourceFingerprint === 'string' ? source.sourceFingerprint : '',
        materializedAt: typeof source.materializedAt === 'string' ? source.materializedAt : '',
    };
}

export function extractPreviewData(dataSource: string) {
    const materializedPreview = extractMaterializedDataSourcePreview(dataSource);
    if (materializedPreview) {
        return materializedPreview.previewData;
    }

    return stripReservedDataSourceKeys(parseDataSourceJson(dataSource));
}

export function writeMaterializedDataSourcePreview(dataSource: string, preview: MaterializedDataSourcePreview) {
    const parsed = parseDataSourceJson(dataSource);
    const rootData = {
        ...stripReservedDataSourceKeys(parsed),
        ...stripReservedDataSourceKeys(preview.previewData),
    };

    return JSON.stringify({
        ...rootData,
        [DATA_SOURCE_CONFIG_KEY]: parsed[DATA_SOURCE_CONFIG_KEY],
        [DATA_SOURCE_PREVIEW_KEY]: {
            ...preview,
            previewData: stripReservedDataSourceKeys(preview.previewData),
        },
    }, null, 2);
}

export function deriveHeaders(dataSource: string, datasetId: DatasetId) {
    const materializedPreview = extractMaterializedDataSourcePreview(dataSource);
    if (materializedPreview) {
        const fieldNames = materializedPreview.validatedFields[datasetId === 'master' ? 'master' : 'transactions'];
        if (fieldNames.length > 0) {
            return fieldNames;
        }
    }

    const parsed = extractPreviewData(dataSource);

    if (datasetId === 'transaction') {
        const firstTransaction = Array.isArray(parsed.transactions) ? parsed.transactions[0] : null;
        const headers = getObjectKeys(firstTransaction);
        return headers.length ? headers : ['customer_id', 'date', 'description', 'amount', 'balance'];
    }

    const customerHeaders = getObjectKeys(parsed.customer);
    if (customerHeaders.length) {
        return customerHeaders;
    }

    const globalHeaders = getObjectKeys(parsed.globals);
    return globalHeaders.length ? globalHeaders : ['customer_id', 'name', 'account_number', 'branch'];
}

function createDatasetConfig(datasetId: DatasetId, dataSource: string): CsvDatasetConfig {
    const label = datasetId === 'master' ? 'Master Data Source' : 'Transaction Data Source';
    const sampleFilePath = '';
    const pathSegments = splitPathSegments(sampleFilePath);

    return {
        id: datasetId,
        label,
        fileType: 'csv',
        pathType: 'static',
        sampleFileNodeId: '',
        sampleFileName: '',
        sampleFilePath,
        pathTemplate: '',
        pathSegments,
        dateVariable: 'date',
        dateFormat: 'DD-MM-YY',
        resolvedSamplePath: '',
        detectedHeaders: deriveHeaders(dataSource, datasetId),
        csv: defaultCsvConfig,
    };
}

function normalizeCsvConfig(raw: unknown): CsvParsingConfig {
    if (!raw || typeof raw !== 'object') {
        return defaultCsvConfig;
    }

    const source = raw as Partial<CsvParsingConfig>;
    return {
        delimiter: typeof source.delimiter === 'string' && source.delimiter.length > 0 ? source.delimiter : defaultCsvConfig.delimiter,
        textQualifier: typeof source.textQualifier === 'string' ? source.textQualifier : defaultCsvConfig.textQualifier,
        escapeCharacter: typeof source.escapeCharacter === 'string' ? source.escapeCharacter : defaultCsvConfig.escapeCharacter,
    };
}

function normalizeDatasetConfig(raw: unknown, datasetId: DatasetId, dataSource: string): CsvDatasetConfig {
    const fallback = createDatasetConfig(datasetId, dataSource);
    if (!raw || typeof raw !== 'object') {
        return fallback;
    }

    const source = raw as Partial<CsvDatasetConfig>;
    const pathTemplate = typeof source.pathTemplate === 'string' && source.pathTemplate.trim()
        ? source.pathTemplate
        : fallback.pathTemplate;
    const pathSegments = Array.isArray(source.pathSegments) && source.pathSegments.length > 0
        ? source.pathSegments
            .filter((segment): segment is PathSegmentConfig => Boolean(segment) && typeof segment.currentValue === 'string')
            .map((segment) => ({
                ...segment,
                pattern: segment.pattern ?? detectDatePathPattern(segment.currentValue),
                isDynamic: Boolean(segment.isDynamic) || Boolean(segment.pattern) || Boolean(detectDatePathPattern(segment.currentValue)),
            }))
        : splitPathSegments(pathTemplate);
    const dateFormat = dateFormats.includes(source.dateFormat as DateFormat) ? source.dateFormat as DateFormat : fallback.dateFormat;

    return {
        ...fallback,
        pathType: source.pathType === 'static' || source.pathType === 'dynamic' ? source.pathType : fallback.pathType,
        sampleFileNodeId: typeof source.sampleFileNodeId === 'string' ? source.sampleFileNodeId : fallback.sampleFileNodeId,
        sampleFileName: typeof source.sampleFileName === 'string' ? source.sampleFileName : fallback.sampleFileName,
        sampleFilePath: typeof source.sampleFilePath === 'string' ? source.sampleFilePath : pathTemplate,
        pathTemplate,
        pathSegments,
        dateFormat,
        resolvedSamplePath: resolvePathFromSegments(pathSegments),
        detectedHeaders: Array.isArray(source.detectedHeaders) && source.detectedHeaders.every((item) => typeof item === 'string')
            ? source.detectedHeaders
            : fallback.detectedHeaders,
        csv: normalizeCsvConfig(source.csv),
    };
}

export function extractDataSourceConfiguration(dataSource: string): TemplateDataSourceConfiguration {
    const parsed = parseDataSourceJson(dataSource);
    const rawConfig = parsed[DATA_SOURCE_CONFIG_KEY];

    if (!rawConfig || typeof rawConfig !== 'object') {
        return {
            version: 1,
            sourceType: 'csv',
            sources: {
                master: createDatasetConfig('master', dataSource),
                transaction: createDatasetConfig('transaction', dataSource),
            },
            keyMapping: {
                masterPrimaryKey: 'account_number',
                transactionForeignKey: 'account_number',
            },
        };
    }

    const config = rawConfig as Partial<TemplateDataSourceConfiguration>;
    const keyMapping = config.keyMapping && typeof config.keyMapping === 'object' ? config.keyMapping : undefined;
    const sourceType: DataSourceType = config.sourceType === 'text' || config.sourceType === 'api' ? config.sourceType : 'csv';

    return {
        version: 1,
        sourceType,
        sources: {
            master: normalizeDatasetConfig(config.sources?.master, 'master', dataSource),
            transaction: normalizeDatasetConfig(config.sources?.transaction, 'transaction', dataSource),
        },
        keyMapping: {
            masterPrimaryKey: typeof keyMapping?.masterPrimaryKey === 'string' ? keyMapping.masterPrimaryKey : 'account_number',
            transactionForeignKey: typeof keyMapping?.transactionForeignKey === 'string' ? keyMapping.transactionForeignKey : 'account_number',
        },
        updatedAt: typeof config.updatedAt === 'string' ? config.updatedAt : undefined,
    };
}

export function writeDataSourceConfiguration(dataSource: string, config: TemplateDataSourceConfiguration) {
    const parsed = parseDataSourceJson(dataSource);
    return JSON.stringify({ ...parsed, [DATA_SOURCE_CONFIG_KEY]: config }, null, 2);
}

export function parseCsvHeaderLine(line: string, csv: CsvParsingConfig) {
    const delimiter = csv.delimiter || ',';
    const qualifier = csv.textQualifier || '"';
    const escapeCharacter = csv.escapeCharacter || qualifier;
    const headers: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        const nextCharacter = line[index + 1];

        if (character === escapeCharacter && nextCharacter === qualifier) {
            current += qualifier;
            index += 1;
            continue;
        }

        if (character === qualifier) {
            inQuotes = !inQuotes;
            continue;
        }

        if (!inQuotes && line.slice(index, index + delimiter.length) === delimiter) {
            headers.push(current.trim());
            current = '';
            index += delimiter.length - 1;
            continue;
        }

        current += character;
    }

    headers.push(current.trim());
    return headers.filter(Boolean);
}

export async function readCsvHeaders(file: File, csv: CsvParsingConfig) {
    const text = await file.text();
    const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? '';
    return parseCsvHeaderLine(firstLine, csv);
}

export function updateDatasetPathSegments(dataset: CsvDatasetConfig, pathSegments: PathSegmentConfig[]): CsvDatasetConfig {
    const pathTemplate = buildPathTemplateFromSegments(pathSegments);
    const hasDynamicSegment = pathSegments.some((segment) => segment.isDynamic);

    return {
        ...dataset,
        pathType: hasDynamicSegment ? 'dynamic' : 'static',
        pathSegments,
        pathTemplate,
        resolvedSamplePath: resolvePathFromSegments(pathSegments),
    };
}
