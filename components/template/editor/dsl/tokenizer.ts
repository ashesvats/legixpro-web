import type { Diagnostic, DslToken, SourceLocation } from "./types";
import { advanceLocation, createDiagnostic, makeLoc } from "./source";

const parseAttrs = (source: string): Record<string, string | true> => {
  const attrs: Record<string, string | true> = {};
  const attrPattern = /([A-Za-z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;

  while ((match = attrPattern.exec(source))) {
    const [, name, doubleQuoted, singleQuoted, bare] = match;
    attrs[name] = doubleQuoted ?? singleQuoted ?? bare ?? true;
  }

  return attrs;
};

export const parseTagToken = (raw: string, loc: SourceLocation, source: string): DslToken | Diagnostic => {
  const close = /^<\/\s*([A-Za-z][\w.-]*)\s*>$/.exec(raw);

  if (close) {
    return { type: "tag-close", loc, raw, name: close[1], attrs: {} };
  }

  const open = /^<\s*([A-Za-z][\w.-]*)([\s\S]*?)(\/?)>$/.exec(raw);

  if (!open) {
    return createDiagnostic(source, loc.offset, {
      code: "PARSE_MALFORMED_TAG",
      source: "parse",
      message: `Malformed tag: ${raw.slice(0, 40)}`,
    });
  }

  return {
    type: open[3] ? "tag-self-close" : "tag-open",
    loc,
    raw,
    name: open[1],
    attrs: parseAttrs(open[2] ?? ""),
  };
};

export function tokenize(source: string): { tokens: DslToken[]; diagnostics: Diagnostic[] } {
  const tokens: DslToken[] = [];
  const diagnostics: Diagnostic[] = [];
  let loc = makeLoc(1, 1, 0);

  while (loc.offset < source.length) {
    const remaining = source.slice(loc.offset);
    const tagIndex = remaining.indexOf("<");
    const interpolationIndex = remaining.indexOf("{{");
    const candidates = [tagIndex, interpolationIndex].filter((index) => index >= 0);
    const nextIndex = candidates.length ? Math.min(...candidates) : -1;

    if (nextIndex > 0 || nextIndex === -1) {
      const value = nextIndex === -1 ? remaining : remaining.slice(0, nextIndex);
      tokens.push({ type: "text", loc, raw: value, value });
      loc = advanceLocation(loc, value);
      continue;
    }

    if (remaining.startsWith("{{")) {
      const end = remaining.indexOf("}}", 2);
      const raw = end >= 0 ? remaining.slice(0, end + 2) : remaining;
      const expression = end >= 0 ? raw.slice(2, -2).trim() : raw.slice(2).trim();

      if (end < 0) {
        diagnostics.push({
          ...createDiagnostic(source, loc.offset, {
            code: "PARSE_UNCLOSED_INTERPOLATION",
            source: "parse",
            message: "Unclosed interpolation",
            quickFixes: [{ id: "close-interpolation", title: "Insert }}" }],
          }),
        });
      }

      tokens.push({ type: "interpolation", loc, raw, value: expression });
      loc = advanceLocation(loc, raw);
      continue;
    }

    const tagEnd = remaining.indexOf(">");
    const raw = tagEnd >= 0 ? remaining.slice(0, tagEnd + 1) : remaining;

    if (tagEnd < 0) {
      diagnostics.push({
        ...createDiagnostic(source, loc.offset, {
          code: "PARSE_UNCLOSED_TAG",
          source: "parse",
          message: "Unclosed tag",
          quickFixes: [{ id: "close-tag", title: "Insert >" }],
        }),
      });
      tokens.push({ type: "text", loc, raw, value: raw });
      loc = advanceLocation(loc, raw);
      continue;
    }

    const tag = parseTagToken(raw, loc, source);

    if ("type" in tag) {
      tokens.push(tag);
    } else {
      diagnostics.push(tag);
    }

    loc = advanceLocation(loc, raw);
  }

  return { tokens, diagnostics };
}
