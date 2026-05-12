import type { FormatName, StatementData } from "./types";

export type EvalContext = {
  data: StatementData;
  locals?: Record<string, unknown>;
};

export function resolvePath(path: string | true | undefined, context: EvalContext): unknown {
  if (!path || path === true) {
    return undefined;
  }

  const trimmed = path.trim();
  const root = { ...context.data, ...(context.locals ?? {}) } as Record<string, unknown>;

  return trimmed.split(".").reduce<unknown>((value, segment) => {
    if (value == null || !segment) {
      return undefined;
    }

    if (Array.isArray(value) && /^\d+$/.test(segment)) {
      return value[Number(segment)];
    }

    if (typeof value === "object") {
      return (value as Record<string, unknown>)[segment];
    }

    return undefined;
  }, root);
}

export function formatValue(value: unknown, format?: FormatName | true): string {
  if (value == null) {
    return "-";
  }

  if (!format || format === true || format === "text") {
    return String(value);
  }

  if (format === "currency") {
    const number = Number(value);
    return Number.isFinite(number)
      ? new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 2,
        }).format(number)
      : String(value);
  }

  if (format === "number") {
    const number = Number(value);
    return Number.isFinite(number) ? new Intl.NumberFormat("en-IN").format(number) : String(value);
  }

  if (format === "date") {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? String(value)
      : new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(date);
  }

  return String(value);
}

export function evaluateExpression(expression: string, context: EvalContext): string {
  const [path, format] = expression.split("|").map((part) => part.trim());
  return formatValue(resolvePath(path, context), format);
}

export function interpolateText(value: string, context: EvalContext): string {
  return value.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expression: string) =>
    evaluateExpression(expression, context)
  );
}

export function isTruthy(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return Boolean(value);
}
