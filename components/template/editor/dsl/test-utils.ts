import { parseDsl } from "./parser";
import { validateAst } from "./validator";
import { sampleData, sampleTemplate } from "../samples";

export function runDslAssertions() {
  const valid = parseDsl(sampleTemplate);
  const validDiagnostics = [...valid.diagnostics, ...validateAst(valid.ast, sampleData)];

  console.assert(validDiagnostics.length === 0, "Sample DSL should parse and validate");

  const malformed = parseDsl("<Page><Section></Page>");

  console.assert(
    malformed.diagnostics.some((diagnostic) => diagnostic.message.includes("Expected closing tag")),
    "Malformed DSL should report a structural error"
  );
}
