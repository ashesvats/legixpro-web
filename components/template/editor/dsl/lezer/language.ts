import { LRLanguage, LanguageSupport, indentNodeProp, foldNodeProp, foldInside, delimitedIndent } from "@codemirror/language";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import { parser } from "./parser";

const configuredParser = parser.configure({
  props: [
    styleTags({
      "OpenTag/Name CloseTag/Name SelfClosingTag/Name": t.tagName,
      "Attribute/Name": t.attributeName,
      AttrValue: t.string,
      InterpolationText: t.variableName,
      Interpolation: t.special(t.brace),
      Text: t.content,
    }),
    indentNodeProp.add({
      OpenTag: delimitedIndent({ closing: ">", align: false }),
    }),
    foldNodeProp.add({
      Template: foldInside,
    }),
  ],
});

export const dslLanguage = LRLanguage.define({
  parser: configuredParser,
  languageData: {
    commentTokens: {},
  },
});

const dslHighlightStyle = HighlightStyle.define([
  { tag: t.tagName, color: "var(--primary)", fontWeight: "600" },
  { tag: t.attributeName, color: "var(--foreground)" },
  { tag: t.string, color: "var(--muted-foreground)" },
  { tag: t.variableName, color: "var(--primary)" },
  { tag: t.special(t.brace), color: "var(--destructive)" },
  { tag: t.content, color: "var(--foreground)" },
]);

export const dslLanguageSupport = () => new LanguageSupport(dslLanguage, [syntaxHighlighting(dslHighlightStyle)]);
