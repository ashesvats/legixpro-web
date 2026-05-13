const attrPattern = /([A-Za-z_:][\w:.-]*)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;

const normalizeTag = (tag: string) => {
  const close = /^<\/\s*([A-Za-z][\w.-]*)\s*>$/.exec(tag);

  if (close) {
    return `</${close[1]}>`;
  }

  const open = /^<\s*([A-Za-z][\w.-]*)([\s\S]*?)(\/?)>$/.exec(tag);

  if (!open) {
    return tag;
  }

  const [, name, attrsSource, selfClosing] = open;
  const attrs: Array<{ name: string; value?: string }> = [];
  let match: RegExpExecArray | null;

  while ((match = attrPattern.exec(attrsSource))) {
    attrs.push({ name: match[1], value: match[2] });
  }

  const attrsText = attrs
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((attr) => (attr.value ? `${attr.name}=${attr.value}` : attr.name))
    .join(" ");

  return `<${name}${attrsText ? ` ${attrsText}` : ""}${selfClosing ? " /" : ""}>`;
};

export const normalizeDslSource = (source: string) =>
  source
    .replace(/\{\{\s*([\s\S]*?)\s*\}\}/g, (_match, expression: string) => `{{ ${expression.trim()} }}`)
    .replace(/<[^>]+>/g, normalizeTag)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
