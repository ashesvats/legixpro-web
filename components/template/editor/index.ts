/**
 * Code-first banking statement template editor.
 *
 * Public contracts stay split by concern:
 * dsl/* parses and validates template source, renderer/* turns AST into React,
 * and editor/* owns temporary browser persistence. Backend storage can replace
 * the storage adapter without changing parser or renderer APIs.
 */
export { default as TemplateEditor } from "./TemplateEditor";
export { parseDsl } from "./dsl/parser";
export { validateAst } from "./dsl/validator";
export type { Diagnostic, DslAst, DslNode, StatementData } from "./dsl/types";
