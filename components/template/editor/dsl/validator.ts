import { resolvePath } from "./evaluate";
import type { Diagnostic, DslAst, DslNode, StatementData } from "./types";

const knownTags = new Set([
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

const requiredAttrs: Record<string, string[]> = {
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

const childRules: Record<string, Set<string>> = {
  Globals: new Set(["Var"]),
  Table: new Set(["Column"]),
};

const getAttr = (node: DslNode, name: string): string | undefined => {
  const value = node.attrs[name];
  return typeof value === "string" ? value : undefined;
};

const pushDiagnostic = (diagnostics: Diagnostic[], node: DslNode, message: string) => {
  diagnostics.push({
    severity: "error",
    message,
    line: node.loc.line,
    column: node.loc.column,
  });
};

const visit = (
  node: DslNode,
  data: StatementData,
  diagnostics: Diagnostic[],
  parent?: DslNode,
  globals = new Set<string>()
) => {
  if (node.type !== "Root" && !knownTags.has(node.type)) {
    pushDiagnostic(diagnostics, node, `Unknown tag <${node.type}>`);
  }

  for (const attrName of requiredAttrs[node.type] ?? []) {
    if (!getAttr(node, attrName)) {
      pushDiagnostic(diagnostics, node, `<${node.type}> is missing required attr "${attrName}"`);
    }
  }

  if (parent && childRules[parent.type] && !childRules[parent.type].has(node.type)) {
    pushDiagnostic(diagnostics, node, `<${node.type}> is not valid inside <${parent.type}>`);
  }

  if (node.type === "Var") {
    const name = getAttr(node, "name");
    if (name) {
      if (globals.has(name)) {
        pushDiagnostic(diagnostics, node, `Duplicate global var "${name}"`);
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
      pushDiagnostic(diagnostics, node, `Unresolved data path "${path}"`);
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
      severity: "error",
      message: "Template must include at least one <Page>",
      line: 1,
      column: 1,
    });
  }

  return diagnostics;
}
