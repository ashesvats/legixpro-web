import { resolvePath } from "./evaluate";
import { createDiagnostic } from "./source";
import type { Diagnostic, DslAst, DslInterpolationNode, DslNode, StatementData } from "./types";

export const knownTags = new Set([
  "Globals",
  "Var",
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
  Var: ["name", "type"],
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
  Globals: new Set(["Var"]),
  Table: new Set(["Column"]),
};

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

const getObjectFieldNames = (value: unknown) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [];
  }

  return Object.keys(value);
};

const isAllowedPlaceholderPath = (
  path: string,
  data: StatementData,
  templateVariables: Set<string>,
  rowFields: Set<string>,
) => {
  if (!path) {
    return false;
  }

  if (templateVariables.has(path)) {
    return true;
  }

  const [root, second, third] = path.split(".");
  const masterFields = new Set([
    ...getObjectFieldNames(data.master),
    ...getObjectFieldNames(data.customer),
  ]);
  const firstTransaction = Array.isArray(data.transactions) ? data.transactions[0] : undefined;
  const transactionFields = new Set(getObjectFieldNames(firstTransaction));

  if ((root === "master" || root === "customer") && Boolean(second)) {
    return masterFields.has(second);
  }

  if (root === "transactions" && /^\d+$/.test(second ?? "") && Boolean(third)) {
    return transactionFields.has(third);
  }

  if (!path.includes(".")) {
    return rowFields.has(path);
  }

  return false;
};

const validateInterpolation = (
  child: DslInterpolationNode,
  parent: DslNode,
  data: StatementData,
  diagnostics: Diagnostic[],
  templateVariables: Set<string>,
  rowFields: Set<string>,
) => {
  const path = parseFilterlessPath(child.expression);
  if (!path) {
    pushDiagnostic(diagnostics, child, "Interpolation must reference a template, master, or transactions variable.", "VALIDATOR_INVALID_PLACEHOLDER");
    return;
  }

  if (!isAllowedPlaceholderPath(path, data, templateVariables, rowFields)) {
    pushDiagnostic(
      diagnostics,
      child,
      `Invalid placeholder "${path}". Use a declared template variable, master.* field, or transactions.* field.`,
      "VALIDATOR_INVALID_PLACEHOLDER"
    );
    return;
  }

  const validationData = getValidationData(parent, undefined, data);
  if (resolvePath(path, { data: validationData }) === undefined && !templateVariables.has(path) && !rowFields.has(path)) {
    pushDiagnostic(diagnostics, child, `Unresolved data path "${path}"`, "VALIDATOR_UNRESOLVED_DATA_PATH");
  }
};

const getRowFields = (node: DslNode, parent: DslNode | undefined, data: StatementData) => {
  const validationData = getValidationData(node, parent, data);
  if (!validationData || typeof validationData !== "object" || Array.isArray(validationData)) {
    return new Set<string>();
  }

  return new Set(Object.keys(validationData));
};

const visit = (
  node: DslNode,
  data: StatementData,
  diagnostics: Diagnostic[],
  parent?: DslNode,
  globals = new Set<string>()
) => {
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

  if (node.type === "Var") {
    const name = getAttr(node, "name");
    if (name) {
      if (globals.has(name)) {
        pushDiagnostic(diagnostics, node, `Duplicate global var "${name}"`, "VALIDATOR_DUPLICATE_GLOBAL");
      }
      globals.add(name);
    }
  }

  for (const pathAttr of ["path", "source", "test", "value"]) {
    const path = getAttr(node, pathAttr);
    if (!path || path.includes("{{") || path.startsWith("http") || path.startsWith("data:")) {
      continue;
    }

    const validationData = getValidationData(node, parent, data);

    if (resolvePath(path.split("|")[0].trim(), { data: validationData }) === undefined) {
      pushDiagnostic(diagnostics, node, `Unresolved data path "${path}"`, "VALIDATOR_UNRESOLVED_DATA_PATH");
    }
  }

  const rowFields = getRowFields(node, parent, data);

  for (const child of node.children) {
    if (child.type === "Interpolation") {
      validateInterpolation(child, node, data, diagnostics, globals, rowFields);
    }
  }

  for (const child of node.children) {
    if ("children" in child) {
      visit(child, data, diagnostics, node, globals);
    }
  }
};

const getValidationData = (node: DslNode, parent: DslNode | undefined, data: StatementData): StatementData => {
  if (parent?.type === "Table" && node.type === "Column") {
    const rows = resolvePath(getAttr(parent, "source"), { data });

    if (Array.isArray(rows) && rows[0] && typeof rows[0] === "object") {
      return rows[0] as StatementData;
    }
  }

  return data;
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
