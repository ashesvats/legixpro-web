import { tokenize } from "./tokenizer";
import { parseDslWithLezer } from "./lezer/adapter";
import { createDiagnostic } from "./source";
import type { Diagnostic, DslAst, DslNode, DslNodeType, ParseResult, ParserEngine } from "./types";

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

export const getParserEngine = (): ParserEngine => {
  if (process.env.NEXT_PUBLIC_TEMPLATE_DSL_PARSER === "lezer") {
    return "lezer";
  }

  return "legacy";
};

export function parseDslLegacy(source: string): ParseResult {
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
          ...createDiagnostic(source, token.loc.offset, {
            code: "PARSE_UNEXPECTED_CLOSING_TAG",
            source: "parse",
            message: `Unexpected closing tag </${token.name}>`,
            quickFixes: [{ id: "remove-closing-tag", title: `Remove </${token.name}>` }],
          }),
        });
        continue;
      }

      if (open.type !== token.name) {
        parserDiagnostics.push({
          ...createDiagnostic(source, token.loc.offset, {
            code: "PARSE_MISMATCHED_CLOSING_TAG",
            source: "parse",
            message: `Expected closing tag </${open.type}> before </${token.name}>`,
            quickFixes: [{ id: "replace-closing-tag", title: `Replace with </${open.type}>` }],
          }),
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
      ...createDiagnostic(source, node.loc.offset, {
        code: "PARSE_UNCLOSED_TAG",
        source: "parse",
        message: `Missing closing tag </${node.type}>`,
        quickFixes: [{ id: "insert-closing-tag", title: `Insert </${node.type}>` }],
      }),
    });
  }

  return {
    ast,
    diagnostics: [...diagnostics, ...parserDiagnostics],
  };
}

export function parseDsl(source: string, engine: ParserEngine = getParserEngine()): ParseResult {
  if (engine === "lezer") {
    return parseDslWithLezer(source);
  }

  return parseDslLegacy(source);
}
