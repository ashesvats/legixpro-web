import { getTemplateCapabilityManifest } from "./manifest";
import { normalizeDslSource } from "./normalize";
import { parseDsl } from "./parser";
import { validateAst } from "./validator";
import type { Diagnostic, StatementData } from "./types";

export type AutoRepairAttempt = {
  source: string;
  diagnostics: Diagnostic[];
};

export type AutoRepairResult = {
  ok: boolean;
  attempts: AutoRepairAttempt[];
  source: string;
};

export type AutoRepairProposer = (context: {
  source: string;
  diagnostics: Diagnostic[];
  attempt: number;
}) => string | Promise<string>;

export const runAutoRepairLoop = async (
  initialSource: string,
  data: StatementData,
  propose: AutoRepairProposer,
  retryLimit = 3
): Promise<AutoRepairResult> => {
  const attempts: AutoRepairAttempt[] = [];
  let source = initialSource;

  for (let attempt = 0; attempt <= retryLimit; attempt += 1) {
    const parsed = parseDsl(source);
    const diagnostics = [...parsed.diagnostics, ...validateAst(parsed.ast, data)];
    attempts.push({ source, diagnostics });

    if (!diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
      return { ok: true, attempts, source };
    }

    if (attempt === retryLimit) {
      break;
    }

    source = normalizeDslSource(await propose({ source, diagnostics, attempt }));
  }

  return { ok: false, attempts, source };
};

export const createPromptContext = (source: string, diagnostics: Diagnostic[]) =>
  JSON.stringify(
    {
      schemaVersion: "1.0",
      manifest: getTemplateCapabilityManifest(),
      source,
      diagnostics: diagnostics.map(({ code, source: diagnosticSource, severity, message, offset, line, column }) => ({
        code,
        source: diagnosticSource,
        severity,
        message,
        offset,
        line,
        column,
      })),
    },
    null,
    2
  );
