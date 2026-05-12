const copiedProperties = [
  "alignItems",
  "backgroundColor",
  "borderBottomColor",
  "borderBottomStyle",
  "borderBottomWidth",
  "borderCollapse",
  "borderLeftColor",
  "borderLeftStyle",
  "borderLeftWidth",
  "borderRadius",
  "borderRightColor",
  "borderRightStyle",
  "borderRightWidth",
  "borderTopColor",
  "borderTopStyle",
  "borderTopWidth",
  "boxSizing",
  "color",
  "display",
  "flex",
  "flexDirection",
  "flexGrow",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "gap",
  "gridTemplateColumns",
  "height",
  "justifyContent",
  "letterSpacing",
  "lineHeight",
  "margin",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "marginTop",
  "minHeight",
  "objectFit",
  "padding",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "textAlign",
  "textTransform",
  "verticalAlign",
  "whiteSpace",
  "width",
] as const;

const unsupportedColorPattern = /\b(?:lab|lch|oklab|oklch|color-mix)\(/i;

const fallbackColors = {
  color: "rgb(15, 23, 42)",
  backgroundColor: "rgba(255, 255, 255, 0)",
  borderColor: "rgb(226, 232, 240)",
};

const sanitizeStyleValue = (property: string, value: string) => {
  if (!unsupportedColorPattern.test(value)) {
    return value;
  }

  if (property === "color") {
    return fallbackColors.color;
  }

  if (property.includes("background")) {
    return fallbackColors.backgroundColor;
  }

  if (property.includes("border")) {
    return fallbackColors.borderColor;
  }

  return "";
};

const copySafeStyles = (source: Element, target: Element) => {
  const computed = window.getComputedStyle(source);
  const targetElement = target as HTMLElement;

  target.removeAttribute("class");

  for (const property of copiedProperties) {
    const value = computed[property];

    if (value) {
      targetElement.style[property] = sanitizeStyleValue(property, value);
    }
  }

  if (source.hasAttribute("data-template-page")) {
    targetElement.style.backgroundColor = "rgb(255, 255, 255)";
    targetElement.style.color = fallbackColors.color;
    targetElement.style.boxShadow = "none";
  }
};

export function createPdfExportClone(source: HTMLElement) {
  const clone = source.cloneNode(true) as HTMLElement;
  const sourceNodes = [source, ...Array.from(source.querySelectorAll("*"))];
  const cloneNodes = [clone, ...Array.from(clone.querySelectorAll("*"))];

  sourceNodes.forEach((sourceNode, index) => {
    const cloneNode = cloneNodes[index];

    if (cloneNode) {
      copySafeStyles(sourceNode, cloneNode);
    }
  });

  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.inset = "0 auto auto -10000px";
  host.style.width = "794px";
  host.style.backgroundColor = "rgb(255, 255, 255)";
  host.style.color = fallbackColors.color;
  host.appendChild(clone);
  document.body.appendChild(host);

  return {
    element: clone,
    cleanup: () => host.remove(),
  };
}
