import { customerFields, transactionFields } from "@/config/template-fields";
import { resolvePath } from "./evaluate";
import { createDiagnostic } from "./source";
import type { Diagnostic, DslAst, DslInterpolationNode, DslNode, StatementData } from "./types";

export const knownTags = new Set([
  "Page",
  "Header",
  "Footer",
  "Section",
  "Row",
  "Column",
  "Grid",
  "Divider",
  "Text",
  "Image",
  "QR",
  "Field",
  "SummaryItem",
  "Table",
  "If",
  "Each",
]);

export const requiredAttrs: Record<string, string[]> = {
  Page: ["id"],
  Field: ["label", "path"],
  SummaryItem: ["label", "path"],
  Table: ["source"],
  If: ["test"],
  Each: ["source"],
  Image: ["src"],
  QR: ["value"],
};

export const childRules: Record<string, Set<string>> = {
  Table: new Set(["Column"]),
};

type ValidationScope = "root" | "transaction-row" | "table-row";

const customerFieldKeys = new Set<string>(customerFields.map((field) => field.key));
const transactionFieldKeys = new Set<string>(transactionFields.map((field) => field.key));

const getAttr = (node: DslNode, name: string): string | undefined => {
  const value = node.attrs[name];
  return typeof value === "string" ? value : undefined;
};

const pushDiagnostic = (
  diagnostics: Diagnostic[],
  node: Pick<DslNode, "loc"> | DslInterpolationNode,
  message: string,
  code: Diagnostic["code"],
  quickFixes?: Diagnostic["quickFixes"]
) => {
  diagnostics.push({
    code,
    source: "validate",
    severity: "error",
    message,
    offset: node.loc.offset,
    line: node.loc.line,
    column: node.loc.column,
    quickFixes,
  });
};

const parseFilterlessPath = (value: string) => value.split("|")[0]?.trim() ?? "";

const getPathGuidance = (scope: ValidationScope, attrName?: string) => {
  if (attrName === "source") {
    return 'Use "transactions" as the source.';
  }

  if (scope === "table-row") {
    return "Use a transaction row field such as description or transactionDate.";
  }

  if (scope === "transaction-row") {
    return "Use customer.* or transactions.0.* fields, or a transaction row field such as description.";
  }

  return "Use customer.* or transactions.0.* fields.";
};

const getFirstTransaction = (data: StatementData): StatementData => {
  const firstTransaction = Array.isArray(data.transactions) ? data.transactions[0] : undefined;

  if (firstTransaction && typeof firstTransaction === "object" && !Array.isArray(firstTransaction)) {
    return firstTransaction as StatementData;
  }

  return {};
};

const getValidationContext = (scope: ValidationScope, data: StatementData) => {
  const row = getFirstTransaction(data);

  if (scope === "table-row") {
    return { data: row };
  }

  if (scope === "transaction-row") {
    return { data, locals: row };
  }

  return { data };
};

const isAllowedDataPath = (path: string, scope: ValidationScope, attrName?: string) => {
  if (!path) {
    return false;
  }

  if (attrName === "source") {
    return path === "transactions";
  }

  if ((scope === "transaction-row" || scope === "table-row") && !path.includes(".")) {
    return transactionFieldKeys.has(path);
  }

  const [root, second, third, fourth] = path.split(".");

  if (root === "customer" && Boolean(second) && !third) {
    return customerFieldKeys.has(second);
  }

  if (root === "transactions" && /^\d+$/.test(second ?? "") && Boolean(third) && !fourth) {
    return transactionFieldKeys.has(third);
  }

  return false;
};

const getNodeScope = (
  node: DslNode,
  parent: DslNode | undefined,
  inheritedScope: ValidationScope,
): ValidationScope => {
  if (parent?.type === "Table" && node.type === "Column" && getAttr(parent, "source") === "transactions") {
    return "table-row";
  }

  return inheritedScope;
};

const validateInterpolation = (
  child: DslInterpolationNode,
  scope: ValidationScope,
  data: StatementData,
  diagnostics: Diagnostic[],
) => {
  const path = parseFilterlessPath(child.expression);

  if (!path) {
    pushDiagnostic(diagnostics, child, "Interpolation must reference a statement data variable.", "VALIDATOR_INVALID_PLACEHOLDER");
    return;
  }

  if (!isAllowedDataPath(path, scope)) {
    pushDiagnostic(
      diagnostics,
      child,
      `Invalid placeholder "${path}". ${getPathGuidance(scope)}`,
      "VALIDATOR_INVALID_PLACEHOLDER"
    );
    return;
  }

  if (resolvePath(path, getValidationContext(scope, data)) === undefined) {
    pushDiagnostic(diagnostics, child, `Unresolved data path "${path}"`, "VALIDATOR_UNRESOLVED_DATA_PATH");
  }
};

const visit = (
  node: DslNode,
  data: StatementData,
  diagnostics: Diagnostic[],
  parent?: DslNode,
  inheritedScope: ValidationScope = "root",
) => {
  const scope = getNodeScope(node, parent, inheritedScope);

  if (node.type !== "Root" && !knownTags.has(node.type)) {
    pushDiagnostic(diagnostics, node, `Unknown tag <${node.type}>`, "VALIDATOR_UNKNOWN_TAG");
  }

  for (const attrName of requiredAttrs[node.type] ?? []) {
    if (!getAttr(node, attrName)) {
      pushDiagnostic(diagnostics, node, `<${node.type}> is missing required attr "${attrName}"`, "VALIDATOR_MISSING_REQUIRED_ATTR", [
        { id: "add-required-attr", title: `Add ${attrName}` },
      ]);
    }
  }

  if (parent && childRules[parent.type] && !childRules[parent.type].has(node.type)) {
    pushDiagnostic(diagnostics, node, `<${node.type}> is not valid inside <${parent.type}>`, "VALIDATOR_INVALID_CHILD");
  }

  for (const pathAttr of ["path", "source", "test", "value"]) {
    const path = getAttr(node, pathAttr);
    if (!path || path.includes("{{") || path.startsWith("http") || path.startsWith("data:")) {
      continue;
    }

    const normalizedPath = path.split("|")[0].trim();

    if (!isAllowedDataPath(normalizedPath, scope, pathAttr)) {
      pushDiagnostic(
        diagnostics,
        node,
        `Invalid data path "${path}". ${getPathGuidance(scope, pathAttr)}`,
        "VALIDATOR_INVALID_PLACEHOLDER"
      );
      continue;
    }

    if (resolvePath(normalizedPath, getValidationContext(scope, data)) === undefined) {
      pushDiagnostic(diagnostics, node, `Unresolved data path "${path}"`, "VALIDATOR_UNRESOLVED_DATA_PATH");
    }
  }

  for (const child of node.children) {
    if (child.type === "Interpolation") {
      validateInterpolation(child, scope, data, diagnostics);
    }
  }

  const nextScope =
    node.type === "Each" && getAttr(node, "source") === "transactions"
      ? "transaction-row"
      : inheritedScope;

  for (const child of node.children) {
    if ("children" in child) {
      visit(child, data, diagnostics, node, nextScope);
    }
  }
};

export function validateAst(ast: DslAst, data: StatementData): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  visit(ast, data, diagnostics);

  if (!ast.children.some((child) => "children" in child && child.type === "Page")) {
    diagnostics.push({
      ...createDiagnostic("", 0, {
        code: "VALIDATOR_MISSING_PAGE",
        source: "validate",
        message: "Template must include at least one <Page>",
        quickFixes: [{ id: "insert-page", title: "Insert <Page>" }],
      }),
      line: 1,
      column: 1,
    });
  }

  return diagnostics;
}
