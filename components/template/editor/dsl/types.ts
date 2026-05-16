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

export type DiagnosticSource = "parse" | "validate" | "data";

export type DiagnosticCode =
  | "PARSE_MALFORMED_TAG"
  | "PARSE_UNEXPECTED_CLOSING_TAG"
  | "PARSE_MISMATCHED_CLOSING_TAG"
  | "PARSE_UNCLOSED_TAG"
  | "PARSE_UNCLOSED_INTERPOLATION"
  | "VALIDATOR_UNKNOWN_TAG"
  | "VALIDATOR_MISSING_REQUIRED_ATTR"
  | "VALIDATOR_INVALID_CHILD"
  | "VALIDATOR_DUPLICATE_GLOBAL"
  | "VALIDATOR_INVALID_PLACEHOLDER"
  | "VALIDATOR_UNRESOLVED_DATA_PATH"
  | "VALIDATOR_MISSING_PAGE"
  | "DATA_INVALID_JSON";

export type SourceLocation = {
  line: number;
  column: number;
  offset: number;
};

export type Diagnostic = {
  code: DiagnosticCode;
  source: DiagnosticSource;
  severity: Severity;
  message: string;
  offset: number;
  line: number;
  column: number;
  quickFixes?: Array<{ id: string; title: string }>;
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

export type ParserEngine = "legacy" | "lezer";

export type StatementData = Record<string, unknown>;

export type FormatName = "currency" | "date" | "number" | "text" | string;
