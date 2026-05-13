import type { Tree } from "@lezer/common";
import { parser as templateParser } from "./parser";
import { parseTagToken } from "../tokenizer";
import { createDiagnostic, getLocation, makeLoc } from "../source";
import type { Diagnostic, DslAst, DslNode, DslNodeType, DslToken, ParseResult } from "../types";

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

const collectTopLevelTokens = (tree: Tree, source: string): Array<DslToken | Diagnostic> => {
  const tokens: Array<DslToken | Diagnostic> = [];

  tree.iterate({
    enter(node) {
      if (node.name === "OpenTag" || node.name === "CloseTag" || node.name === "SelfClosingTag") {
        const raw = source.slice(node.from, node.to);
        const loc = getLocation(source, node.from);
        tokens.push(parseTagToken(raw, loc, source));
        return false;
      }

      if (node.name === "Interpolation") {
        const raw = source.slice(node.from, node.to);
        tokens.push({
          type: "interpolation",
          loc: getLocation(source, node.from),
          raw,
          value: raw.slice(2, -2).trim(),
        });
        return false;
      }

      if (node.name === "Text") {
        const raw = source.slice(node.from, node.to);
        tokens.push({
          type: "text",
          loc: getLocation(source, node.from),
          raw,
          value: raw,
        });
        return false;
      }

      return true;
    },
  });

  return tokens;
};

export const parseLezerCst = (source: string): Tree => templateParser.parse(source);

export function parseDslWithLezer(source: string): ParseResult {
  const tree = parseLezerCst(source);
  const ast: DslAst = {
    type: "Root",
    attrs: {},
    loc: makeLoc(1, 1, 0),
    children: [],
  };
  const stack: DslNode[] = [ast];
  const diagnostics: Diagnostic[] = [];

  for (const token of collectTopLevelTokens(tree, source)) {
    if (!("type" in token)) {
      diagnostics.push(token);
      continue;
    }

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
        diagnostics.push(
          createDiagnostic(source, token.loc.offset, {
            code: "PARSE_UNEXPECTED_CLOSING_TAG",
            source: "parse",
            message: `Unexpected closing tag </${token.name}>`,
            quickFixes: [{ id: "remove-closing-tag", title: `Remove </${token.name}>` }],
          })
        );
        continue;
      }

      if (open.type !== token.name) {
        diagnostics.push(
          createDiagnostic(source, token.loc.offset, {
            code: "PARSE_MISMATCHED_CLOSING_TAG",
            source: "parse",
            message: `Expected closing tag </${open.type}> before </${token.name}>`,
            quickFixes: [{ id: "replace-closing-tag", title: `Replace with </${open.type}>` }],
          })
        );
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
    diagnostics.push(
      createDiagnostic(source, node.loc.offset, {
        code: "PARSE_UNCLOSED_TAG",
        source: "parse",
        message: `Missing closing tag </${node.type}>`,
        quickFixes: [{ id: "insert-closing-tag", title: `Insert </${node.type}>` }],
      })
    );
  }

  return { ast, diagnostics };
}
