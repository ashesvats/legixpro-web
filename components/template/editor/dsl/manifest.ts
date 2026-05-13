import { childRules, knownTags, requiredAttrs } from "./validator";

const optionalAttrs: Record<string, string[]> = {
  Var: ["default"],
  Page: ["size", "margin"],
  Section: ["title", "align"],
  Row: ["justify", "align", "gap"],
  Column: ["header", "path", "format", "width", "align", "gap"],
  Grid: ["cols", "gap"],
  Text: ["style"],
  Field: ["format"],
  SummaryItem: ["format", "emphasize"],
  Image: ["alt", "width", "height"],
};

export const TEMPLATE_CAPABILITY_MANIFEST_VERSION = "1.0";

export type TemplateCapabilityManifest = {
  schemaVersion: "1.0";
  allowedTags: string[];
  attrs: Record<string, { required: string[]; optional: string[] }>;
  nesting: Record<string, string[]>;
  dataPathAttrs: string[];
  parserEngines: Array<"legacy" | "lezer">;
};

export const templateCapabilityManifest: TemplateCapabilityManifest = {
  schemaVersion: TEMPLATE_CAPABILITY_MANIFEST_VERSION,
  allowedTags: [...knownTags].sort(),
  attrs: [...knownTags].sort().reduce<TemplateCapabilityManifest["attrs"]>((acc, tag) => {
    acc[tag] = {
      required: requiredAttrs[tag] ?? [],
      optional: optionalAttrs[tag] ?? [],
    };
    return acc;
  }, {}),
  nesting: Object.fromEntries(Object.entries(childRules).map(([tag, children]) => [tag, [...children].sort()])),
  dataPathAttrs: ["path", "source", "test", "value"],
  parserEngines: ["legacy", "lezer"],
};

export const getTemplateCapabilityManifest = () => templateCapabilityManifest;
