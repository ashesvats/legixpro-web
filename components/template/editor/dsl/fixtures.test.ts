import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { sampleData, sampleTemplate } from "../samples";
import { parseDsl, parseDslLegacy } from "./parser";
import { countDiagnosticsByCode } from "./telemetry";
import { validateAst } from "./validator";

const normalizeAst = (value: unknown) => JSON.parse(JSON.stringify(value));

const assertParity = (source: string) => {
  const legacy = parseDslLegacy(source);
  const lezer = parseDsl(source, "lezer");

  assert.deepEqual(normalizeAst(lezer.ast), normalizeAst(legacy.ast));
  assert.equal(
    lezer.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length,
    legacy.diagnostics.filter((diagnostic) => diagnostic.severity === "error").length
  );

  return { legacy, lezer };
};

const valid = assertParity(sampleTemplate);
const validDiagnostics = [...valid.lezer.diagnostics, ...validateAst(valid.lezer.ast, sampleData)];
assert.equal(validDiagnostics.length, 0, "Sample DSL should parse and validate");

const malformedClosing = assertParity("<Page><Section></Page>");
assert.ok(
  malformedClosing.lezer.diagnostics.some((diagnostic) => diagnostic.code === "PARSE_MISMATCHED_CLOSING_TAG"),
  "Malformed closing tag should report a coded mismatch"
);

const selfClosing = assertParity('<Page id="p"><Field label="Name" path="customer.fullName" /></Page>');
const field = selfClosing.lezer.ast.children[0];
assert.ok("children" in field);
assert.deepEqual(field.children[0], {
  type: "Field",
  attrs: { label: "Name", path: "customer.fullName" },
  loc: { line: 1, column: 14, offset: 13 },
  children: [],
});

const interpolation = assertParity("<Page id=\"p\">Hello {{ customer.fullName }}</Page>");
assert.ok("children" in interpolation.lezer.ast.children[0]);
assert.equal(interpolation.lezer.ast.children[0].children[1].type, "Interpolation");

const invalidPlaceholder = parseDsl('<Page id="p"><Text>{{ client.name }}</Text></Page>', 'lezer');
const invalidPlaceholderDiagnostics = validateAst(invalidPlaceholder.ast, sampleData);
assert.ok(
  invalidPlaceholderDiagnostics.some((diagnostic) => diagnostic.code === 'VALIDATOR_INVALID_PLACEHOLDER'),
  'Unknown placeholder roots should report an invalid placeholder diagnostic'
);

const eachRowScope = parseDsl('<Page id="p"><Each source="transactions"><Text>{{ description }}</Text></Each></Page>', 'lezer');
const eachRowScopeDiagnostics = validateAst(eachRowScope.ast, sampleData);
assert.equal(
  eachRowScopeDiagnostics.length,
  0,
  'Transaction loops should allow row-local transaction fields'
);

const adHocRoot = parseDsl('<Page id="p"><Text>{{ statement_period }}</Text></Page>', 'lezer');
const adHocRootDiagnostics = validateAst(adHocRoot.ast, sampleData);
assert.ok(
  adHocRootDiagnostics.some((diagnostic) => diagnostic.code === 'VALIDATOR_INVALID_PLACEHOLDER'),
  'Ad hoc root-level placeholders should be rejected by the statement contract'
);

const startedAt = performance.now();
for (let index = 0; index < 50; index += 1) {
  const parsed = parseDsl(sampleTemplate, "lezer");
  validateAst(parsed.ast, sampleData);
}
const averageMs = (performance.now() - startedAt) / 50;
assert.ok(averageMs < 20, `Parse+validate should stay under 20ms on average, got ${averageMs.toFixed(2)}ms`);

const telemetry = countDiagnosticsByCode(malformedClosing.lezer.diagnostics);
assert.equal(telemetry.byCode.PARSE_MISMATCHED_CLOSING_TAG, 1);

console.log(`DSL fixtures passed. Average parse+validate: ${averageMs.toFixed(2)}ms`);
