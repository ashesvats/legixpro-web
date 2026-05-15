'use client';

import { SummaryCard } from '@/components/data-source-configuration/DataSourceShared';
import type { TemplateDataSourceConfiguration, ValidationState } from '@/components/data-source-configuration/data-source-configuration.types';

type ReviewStepProps = {
    config: TemplateDataSourceConfiguration;
    validation: ValidationState;
};

function csvOptionsLabel(config: TemplateDataSourceConfiguration, datasetId: 'master' | 'transaction') {
    const csv = config.sources[datasetId].csv;
    const delimiter = csv.delimiter === '\t' ? 'Tab' : csv.delimiter;
    return `delimiter ${delimiter}, qualifier ${csv.textQualifier || 'none'}, escape ${csv.escapeCharacter || 'none'}`;
}

export function ReviewStep({ config, validation }: ReviewStepProps) {
    return (
        <div className="grid gap-4 xl:grid-cols-2">
            <SummaryCard
                title="Source Type"
                rows={[
                    ['Selected source', config.sourceType.toUpperCase()],
                    ['Active setup', config.sourceType === 'csv' ? 'CSV sample files' : 'Not available yet'],
                ]}
            />
            <SummaryCard
                title="Master Dataset"
                rows={[
                    ['Sample file', config.sources.master.sampleFilePath || '-'],
                    ['Path type', config.sources.master.pathType],
                    ['Path template', config.sources.master.pathTemplate],
                    ['Resolved path', config.sources.master.resolvedSamplePath],
                    ['CSV options', csvOptionsLabel(config, 'master')],
                ]}
                headers={config.sources.master.detectedHeaders}
            />
            <SummaryCard
                title="Transaction Dataset"
                rows={[
                    ['Sample file', config.sources.transaction.sampleFilePath || '-'],
                    ['Path type', config.sources.transaction.pathType],
                    ['Path template', config.sources.transaction.pathTemplate],
                    ['Resolved path', config.sources.transaction.resolvedSamplePath],
                    ['CSV options', csvOptionsLabel(config, 'transaction')],
                ]}
                headers={config.sources.transaction.detectedHeaders}
            />
            <SummaryCard
                title="Dataset Relationship"
                rows={[
                    ['Master primary key', `master.${config.keyMapping.masterPrimaryKey || '-'}`],
                    ['Transaction foreign key', `transaction.${config.keyMapping.transactionForeignKey || '-'}`],
                    ['Validation', validation.mapping.status === 'valid' ? validation.mapping.message : 'Pending validation'],
                ]}
            />
        </div>
    );
}
