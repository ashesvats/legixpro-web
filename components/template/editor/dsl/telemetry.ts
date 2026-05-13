import type { Diagnostic } from "./types";

export type DiagnosticTelemetry = {
  schemaVersion: "1.0";
  total: number;
  byCode: Record<string, number>;
};

export const countDiagnosticsByCode = (diagnostics: Diagnostic[]): DiagnosticTelemetry => ({
  schemaVersion: "1.0",
  total: diagnostics.length,
  byCode: diagnostics.reduce<Record<string, number>>((acc, diagnostic) => {
    acc[diagnostic.code] = (acc[diagnostic.code] ?? 0) + 1;
    return acc;
  }, {}),
});
