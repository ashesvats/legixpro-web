import type { Diagnostic, DiagnosticCode, DiagnosticSource, Severity, SourceLocation } from "./types";

export const makeLoc = (line: number, column: number, offset: number): SourceLocation => ({
  line,
  column,
  offset,
});

export const getLocation = (source: string, offset: number): SourceLocation => {
  let line = 1;
  let column = 1;
  const boundedOffset = Math.max(0, Math.min(offset, source.length));

  for (let index = 0; index < boundedOffset; index += 1) {
    if (source[index] === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }

  return makeLoc(line, column, boundedOffset);
};

export const advanceLocation = (loc: SourceLocation, value: string): SourceLocation => {
  let line = loc.line;
  let column = loc.column;

  for (const char of value) {
    if (char === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }

  return makeLoc(line, column, loc.offset + value.length);
};

export const createDiagnostic = (
  sourceText: string,
  offset: number,
  options: {
    code: DiagnosticCode;
    source: DiagnosticSource;
    severity?: Severity;
    message: string;
    quickFixes?: Diagnostic["quickFixes"];
  }
): Diagnostic => {
  const loc = getLocation(sourceText, offset);

  return {
    code: options.code,
    source: options.source,
    severity: options.severity ?? "error",
    message: options.message,
    offset: loc.offset,
    line: loc.line,
    column: loc.column,
    quickFixes: options.quickFixes,
  };
};
