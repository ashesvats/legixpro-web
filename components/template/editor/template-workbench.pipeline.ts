import { createDiagnostic } from "./dsl/source";
import type { Diagnostic, DslAst, StatementData } from "./dsl/types";
import { parseDsl } from "./dsl/parser";
import { validateAst } from "./dsl/validator";
import { sampleData } from "./samples";

export type PipelineState = {
    ast: DslAst;
    diagnostics: Diagnostic[];
    data: StatementData;
    dataDiagnostics: Diagnostic[];
};

export const defaultDataSource = JSON.stringify(sampleData, null, 2);

const parseJsonData = (source: string): { data: StatementData; diagnostics: Diagnostic[] } => {
    try {
        const parsed = JSON.parse(source) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return { data: parsed as StatementData, diagnostics: [] };
        }
        return { data: sampleData, diagnostics: [] };
    } catch (error) {
        return {
            data: sampleData,
            diagnostics: [
                createDiagnostic(source, 0, {
                    code: "DATA_INVALID_JSON",
                    source: "data",
                    message: error instanceof Error ? `Sample data JSON: ${error.message}` : "Sample data JSON is invalid",
                }),
            ],
        };
    }
};

export const buildPipeline = (source: string, dataSource: string): PipelineState => {
    const parsedData = parseJsonData(dataSource);
    const parsed = parseDsl(source);
    const validation = validateAst(parsed.ast, parsedData.data);

    return {
        ast: parsed.ast,
        diagnostics: [...parsed.diagnostics, ...validation],
        data: parsedData.data,
        dataDiagnostics: parsedData.diagnostics,
    };
};

export const getSearchMatches = (source: string, term: string) => {
    if (!term) {
        return [];
    }

    const matches: number[] = [];
    const haystack = source.toLowerCase();
    const needle = term.toLowerCase();
    let index = haystack.indexOf(needle);

    while (index >= 0) {
        matches.push(index);
        index = haystack.indexOf(needle, index + needle.length);
    }

    return matches;
};

export const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
