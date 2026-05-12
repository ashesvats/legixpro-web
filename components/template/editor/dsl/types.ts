export type DslNodeType =
  | "Root"
  | "Globals"
  | "Var"
  | "Page"
  | "Header"
  | "Footer"
  | "Section"
  | "Row"
  | "Column"
  | "Grid"
  | "Divider"
  | "Text"
  | "Image"
  | "QR"
  | "Field"
  | "SummaryItem"
  | "Table"
  | "If"
  | "Each";

export type TokenType = "tag-open" | "tag-close" | "tag-self-close" | "text" | "interpolation";

export type Severity = "error" | "warning";

export type SourceLocation = {
  line: number;
  column: number;
  offset: number;
};

export type Diagnostic = {
  severity: Severity;
  message: string;
  line: number;
  column: number;
};

export type DslToken = {
  type: TokenType;
  loc: SourceLocation;
  raw: string;
  name?: string;
  attrs?: Record<string, string | true>;
  value?: string;
};

export type DslNode = {
  type: DslNodeType;
  loc: SourceLocation;
  attrs: Record<string, string | true>;
  children: Array<DslNode | DslTextNode | DslInterpolationNode>;
};

export type DslTextNode = {
  type: "TextNode";
  loc: SourceLocation;
  value: string;
};

export type DslInterpolationNode = {
  type: "Interpolation";
  loc: SourceLocation;
  expression: string;
};

export type DslAst = DslNode & {
  type: "Root";
};

export type ParseResult = {
  ast: DslAst;
  diagnostics: Diagnostic[];
};

export type StatementData = Record<string, unknown>;

export type FormatName = "currency" | "date" | "number" | "text" | string;
