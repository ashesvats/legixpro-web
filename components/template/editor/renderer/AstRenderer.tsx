"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatValue, interpolateText, isTruthy, resolvePath } from "../dsl/evaluate";
import type { DslAst, DslNode, DslTextNode, StatementData } from "../dsl/types";
import { useTemplateEditorStore } from "@/stores/templateEditorStore";

type RendererProps = {
  ast: DslAst;
  data: StatementData;
  previewRef?: React.RefObject<HTMLDivElement | null>;
};

type RenderContext = {
  data: StatementData;
  locals?: Record<string, unknown>;
};

const gapClass: Record<string, string> = {
  "1": "gap-1",
  "2": "gap-2",
  "3": "gap-3",
  "4": "gap-4",
  "6": "gap-6",
};

const styleTokens: Record<string, string> = {
  "text-xs": "text-[9px]",
  "text-sm": "text-[10px]",
  "text-base": "text-[11px]",
  "text-lg": "text-sm",
  "text-2xl": "text-xl",
  "font-bold": "font-bold",
  "font-semibold": "font-semibold",
  "text-primary": "text-blue-700",
  "text-muted": "text-slate-500",
};

const attr = (node: DslNode, name: string): string | undefined => {
  const value = node.attrs[name];
  return typeof value === "string" ? value : undefined;
};

const boolAttr = (node: DslNode, name: string): boolean => {
  const value = node.attrs[name];
  return value === true || value === "true";
};

const renderTextChildren = (node: DslNode, context: RenderContext): string =>
  node.children
    .map((child) => {
      if (child.type === "TextNode") {
        return interpolateText(child.value, context);
      }

      if (child.type === "Interpolation") {
        return formatValue(resolvePath(child.expression, context));
      }

      return "";
    })
    .join("")
    .trim();

const classFromStyle = (value?: string) =>
  value
    ?.split(/\s+/)
    .map((token) => styleTokens[token] ?? "")
    .join(" ");

const renderChildren = (node: DslNode, context: RenderContext): ReactNode =>
  node.children.map((child, index) => {
    if (child.type === "TextNode") {
      return <TextFragment key={`${child.loc.offset}-${index}`} node={child} context={context} />;
    }

    if (child.type === "Interpolation") {
      return formatValue(resolvePath(child.expression, context));
    }

    return <NodeRenderer key={`${child.type}-${child.loc.offset}-${index}`} node={child} context={context} />;
  });

function TextFragment({ node, context }: { node: DslTextNode; context: RenderContext }) {
  const value = interpolateText(node.value, context);
  return value.trim() ? value : null;
}

function NodeRenderer({ node, context }: { node: DslNode; context: RenderContext }) {
  const { selectedNode, setSelectedNode, isEditing } = useTemplateEditorStore();
  const isSelected = selectedNode?.loc.offset === node.loc.offset;

  const selectionClass = cn(
    isEditing && "cursor-pointer transition-all hover:outline hover:outline-1 hover:outline-blue-500 hover:outline-offset-2",
    isEditing && isSelected && "outline outline-2 outline-blue-600 outline-offset-2 z-10"
  );

  const clickProps = isEditing
    ? {
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          setSelectedNode(node);
        },
      }
    : {};

  if (node.type === "Header") {
    return <header className={cn("flex flex-col gap-5", selectionClass)} {...clickProps}>{renderChildren(node, context)}</header>;
  }

  if (node.type === "Footer") {
    return <footer className={cn("mt-auto flex flex-col gap-4 pt-8", selectionClass)} {...clickProps}>{renderChildren(node, context)}</footer>;
  }

  if (node.type === "Section") {
    const align = attr(node, "align");
    return (
      <section className={cn("flex flex-col gap-3", align === "center" && "items-center text-center", selectionClass)} {...clickProps}>
        {attr(node, "title") ? (
          <h2 className="w-full border-b border-blue-500 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue-700">
            {attr(node, "title")}
          </h2>
        ) : null}
        {renderChildren(node, context)}
      </section>
    );
  }

  if (node.type === "Row") {
    const justify = attr(node, "justify");
    const align = attr(node, "align");
    return (
      <div
        className={cn(
          "flex gap-4",
          justify === "space-between" && "justify-between",
          justify === "center" && "justify-center",
          align === "start" && "items-start",
          align === "end" && "items-end",
          align === "center" && "items-center",
          selectionClass
        )}
        {...clickProps}
      >
        {renderChildren(node, context)}
      </div>
    );
  }

  if (node.type === "Column") {
    return (
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          gapClass[attr(node, "gap") ?? ""] ?? "gap-1",
          attr(node, "align") === "end" && "items-end text-right",
          selectionClass
        )}
        {...clickProps}
      >
        {renderChildren(node, context)}
      </div>
    );
  }

  if (node.type === "Grid") {
    const cols = attr(node, "cols") === "3" ? "grid-cols-3" : "grid-cols-2";
    return <div className={cn("grid", cols, gapClass[attr(node, "gap") ?? ""] ?? "gap-3", selectionClass)} {...clickProps}>{renderChildren(node, context)}</div>;
  }

  if (node.type === "Divider") {
    return <div className={cn("h-px w-full bg-blue-700", selectionClass)} {...clickProps} />;
  }

  if (node.type === "Text") {
    return <p className={cn("leading-snug", classFromStyle(attr(node, "style")), selectionClass)} {...clickProps}>{renderTextChildren(node, context)}</p>;
  }

  if (node.type === "Field") {
    return (
      <div className={cn("grid grid-cols-[96px_1fr] gap-3 text-[10px] leading-snug", selectionClass)} {...clickProps}>
        <span className="text-slate-500">{attr(node, "label")}</span>
        <span className="font-medium text-slate-950">{formatValue(resolvePath(attr(node, "path"), context), attr(node, "format"))}</span>
      </div>
    );
  }

  if (node.type === "SummaryItem") {
    const emphasized = boolAttr(node, "emphasize");
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 text-[10px]",
          emphasized && "rounded-md bg-blue-100 p-4 text-center",
          selectionClass
        )}
        {...clickProps}
      >
        <span className={cn("text-slate-500", emphasized && "w-full text-blue-700")}>{attr(node, "label")}</span>
        <strong className={cn("text-slate-950", emphasized && "w-full text-xl text-blue-700")}>
          {formatValue(resolvePath(attr(node, "path"), context), attr(node, "format"))}
        </strong>
      </div>
    );
  }

  if (node.type === "Table") {
    const rows = resolvePath(attr(node, "source"), context);
    const columns = node.children.filter((child): child is DslNode => "children" in child && child.type === "Column");

    return (
      <table className={cn("w-full border-collapse text-[9px]", selectionClass)} {...clickProps}>
        <thead>
          <tr className="bg-blue-700 text-left text-white">
            {columns.map((column) => (
              <th key={`${column.loc.offset}-${attr(column, "header")}`} className="px-2 py-2 font-semibold" style={widthStyle(attr(column, "width"))}>
                {attr(column, "header")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(Array.isArray(rows) ? rows : []).map((row, rowIndex) => (
            <tr key={rowIndex} className="odd:bg-white even:bg-slate-100">
              {columns.map((column) => (
                <td
                  key={`${rowIndex}-${column.loc.offset}`}
                  className={cn("border-b border-slate-200 px-2 py-2", attr(column, "align") === "right" && "text-right")}
                >
                  {formatValue(resolvePath(attr(column, "path"), { data: row as StatementData }), attr(column, "format"))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  if (node.type === "If") {
    return isTruthy(resolvePath(attr(node, "test"), context)) ? renderChildren(node, context) : null;
  }

  if (node.type === "Each") {
    const rows = resolvePath(attr(node, "source"), context);
    const localName = attr(node, "as") ?? "item";

    return Array.isArray(rows)
      ? rows.map((row, index) => (
          <div
            key={index}
          >
            {renderChildren(node, {
              ...context,
              locals: {
                ...context.locals,
                ...(row && typeof row === "object" && !Array.isArray(row) ? row as Record<string, unknown> : {}),
                [localName]: row,
                index,
              },
            })}
          </div>
        ))
      : null;
  }

  if (node.type === "QR") {
    const value = formatValue(resolvePath(attr(node, "value"), context));
    return (
      <div aria-label={`QR payload: ${value}`} className={cn("grid size-16 grid-cols-5 grid-rows-5 gap-px bg-white p-1 ring-1 ring-slate-300", selectionClass)} {...clickProps}>
        {Array.from({ length: 25 }).map((_, index) => (
          <span key={index} className={cn((value.charCodeAt(index % value.length) + index) % 3 ? "bg-slate-950" : "bg-white")} />
        ))}
      </div>
    );
  }

  if (node.type === "Image") {
    // DSL templates may point at data URLs or backend-hosted logos not present in Next image config.
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={attr(node, "alt") ?? ""} className={cn("max-h-20 max-w-40 object-contain", selectionClass)} src={attr(node, "src")} {...clickProps} />;
  }

  return <>{renderChildren(node, context)}</>;
}

const widthStyle = (width?: string): CSSProperties | undefined => {
  if (!width) {
    return undefined;
  }

  return { width: /^\d+$/.test(width) ? `${width}px` : width };
};

export function AstRenderer({ ast, data, previewRef }: RendererProps) {
  const { selectedNode, setSelectedNode, isEditing } = useTemplateEditorStore();
  const pages = ast.children.filter((child): child is DslNode => "children" in child && child.type === "Page");

  return (
    <div ref={previewRef} className="flex flex-col items-center gap-8 py-8">
      {pages.map((page) => {
        const isSelected = selectedNode?.loc.offset === page.loc.offset;
        return (
          <article
            key={attr(page, "id") ?? page.loc.offset}
            data-template-page
            className={cn(
              "flex min-h-[1123px] w-[794px] flex-col gap-6 bg-white p-[58px] text-slate-950 shadow-lg ring-1 ring-slate-200",
              isEditing && "cursor-pointer transition-all hover:outline hover:outline-1 hover:outline-blue-500 hover:outline-offset-2",
              isEditing && isSelected && "outline outline-2 outline-blue-600 outline-offset-2 z-10"
            )}
            onClick={(e) => {
              if (!isEditing) return;
              e.stopPropagation();
              setSelectedNode(page);
            }}
          >
            {renderChildren(page, { data })}
          </article>
        );
      })}
    </div>
  );
}
