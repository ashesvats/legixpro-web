import { tokenize } from "./tokenizer";
import type { Diagnostic, DslAst, DslNode, DslNodeType, ParseResult } from "./types";

const nodeTypes = new Set<DslNodeType>([
  "Root",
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

const toNodeType = (name: string): DslNodeType => {
  if (nodeTypes.has(name as DslNodeType)) {
    return name as DslNodeType;
  }

  return name as DslNodeType;
};

export function parseDsl(source: string): ParseResult {
  const { tokens, diagnostics } = tokenize(source);
  const ast: DslAst = {
    type: "Root",
    attrs: {},
    loc: { line: 1, column: 1, offset: 0 },
    children: [],
  };
  const stack: DslNode[] = [ast];
  const parserDiagnostics: Diagnostic[] = [];

  for (const token of tokens) {
    const current = stack[stack.length - 1];

    if (token.type === "text") {
      if (token.value?.length) {
        current.children.push({ type: "TextNode", loc: token.loc, value: token.value });
      }
      continue;
    }

    if (token.type === "interpolation") {
      current.children.push({
        type: "Interpolation",
        loc: token.loc,
        expression: token.value ?? "",
      });
      continue;
    }

    if (!token.name) {
      continue;
    }

    if (token.type === "tag-close") {
      const open = stack[stack.length - 1];

      if (!open || open.type === "Root") {
        parserDiagnostics.push({
          severity: "error",
          message: `Unexpected closing tag </${token.name}>`,
          line: token.loc.line,
          column: token.loc.column,
        });
        continue;
      }

      if (open.type !== token.name) {
        parserDiagnostics.push({
          severity: "error",
          message: `Expected closing tag </${open.type}> before </${token.name}>`,
          line: token.loc.line,
          column: token.loc.column,
        });
        continue;
      }

      stack.pop();
      continue;
    }

    const node: DslNode = {
      type: toNodeType(token.name),
      attrs: token.attrs ?? {},
      loc: token.loc,
      children: [],
    };

    current.children.push(node);

    if (token.type === "tag-open") {
      stack.push(node);
    }
  }

  for (let index = stack.length - 1; index > 0; index -= 1) {
    const node = stack[index];
    parserDiagnostics.push({
      severity: "error",
      message: `Missing closing tag </${node.type}>`,
      line: node.loc.line,
      column: node.loc.column,
    });
  }

  return {
    ast,
    diagnostics: [...diagnostics, ...parserDiagnostics],
  };
}
