import type { Diagnostic, DslToken, SourceLocation } from "./types";

type Cursor = SourceLocation;

const makeLoc = (line: number, column: number, offset: number): Cursor => ({
  line,
  column,
  offset,
});

const advance = (loc: Cursor, value: string): Cursor => {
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

const parseTag = (raw: string, loc: SourceLocation): DslToken | Diagnostic => {
  const close = /^<\/\s*([A-Za-z][\w.-]*)\s*>$/.exec(raw);

  if (close) {
    return { type: "tag-close", loc, raw, name: close[1], attrs: {} };
  }

  const open = /^<\s*([A-Za-z][\w.-]*)([\s\S]*?)(\/?)>$/.exec(raw);

  if (!open) {
    return {
      severity: "error",
      message: `Malformed tag: ${raw.slice(0, 40)}`,
      line: loc.line,
      column: loc.column,
    };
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
      loc = advance(loc, value);
      continue;
    }

    if (remaining.startsWith("{{")) {
      const end = remaining.indexOf("}}", 2);
      const raw = end >= 0 ? remaining.slice(0, end + 2) : remaining;
      const expression = end >= 0 ? raw.slice(2, -2).trim() : raw.slice(2).trim();

      if (end < 0) {
        diagnostics.push({
          severity: "error",
          message: "Unclosed interpolation",
          line: loc.line,
          column: loc.column,
        });
      }

      tokens.push({ type: "interpolation", loc, raw, value: expression });
      loc = advance(loc, raw);
      continue;
    }

    const tagEnd = remaining.indexOf(">");
    const raw = tagEnd >= 0 ? remaining.slice(0, tagEnd + 1) : remaining;

    if (tagEnd < 0) {
      diagnostics.push({
        severity: "error",
        message: "Unclosed tag",
        line: loc.line,
        column: loc.column,
      });
      tokens.push({ type: "text", loc, raw, value: raw });
      loc = advance(loc, raw);
      continue;
    }

    const tag = parseTag(raw, loc);

    if ("type" in tag) {
      tokens.push(tag);
    } else {
      diagnostics.push(tag);
    }

    loc = advance(loc, raw);
  }

  return { tokens, diagnostics };
}
