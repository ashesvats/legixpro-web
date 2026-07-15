/**
 * Report Studio — Nunjucks filter library (WP2)
 *
 * Formatting filters registered on the report-scoped Nunjucks environment
 * (see `nunjucks-env.ts`). All filters are null-safe: a null/undefined/NaN
 * input passes through as an empty string (or the raw value for `default`-ish
 * behavior is intentionally NOT applied here — callers use Nunjucks' own
 * `default` filter for that) rather than throwing, since these run inside
 * report templates authored by non-engineers.
 */

import { format as formatDate, isValid as isValidDate, parseISO } from "date-fns"

/** Coerce a value that might be a Date, ISO string, or epoch number into a Date. */
function toDate(value: unknown): Date | null {
  if (value == null) return null
  if (value instanceof Date) {
    return isValidDate(value) ? value : null
  }
  if (typeof value === "number") {
    const d = new Date(value)
    return isValidDate(d) ? d : null
  }
  if (typeof value === "string") {
    if (value.trim() === "") return null
    const parsed = parseISO(value)
    if (isValidDate(parsed)) return parsed
    const fallback = new Date(value)
    return isValidDate(fallback) ? fallback : null
  }
  return null
}

/** Coerce a value into a finite number, or null if it can't be. */
function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * `currency(value, currencyCode = "USD")` — locale-formatted currency.
 * Null/invalid input renders as an empty string.
 */
export function currency(value: unknown, currencyCode = "USD"): string {
  const n = toNumber(value)
  if (n === null) return ""
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode || "USD",
    }).format(n)
  } catch {
    // Unknown/invalid currency code — fall back to plain number formatting.
    return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
  }
}

/**
 * `date(value, fmt = "yyyy-MM-dd")` — date-fns formatted date.
 * Accepts Date objects, ISO strings, or epoch numbers. Null/invalid input
 * renders as an empty string.
 */
export function dateFilter(value: unknown, fmt = "yyyy-MM-dd"): string {
  const d = toDate(value)
  if (d === null) return ""
  try {
    return formatDate(d, fmt)
  } catch {
    return ""
  }
}

/**
 * `number(value, decimals?)` — locale-formatted plain number.
 * When `decimals` is omitted, uses up to 2 fraction digits without forcing
 * trailing zeros. Null/invalid input renders as an empty string.
 */
export function number(value: unknown, decimals?: number): string {
  const n = toNumber(value)
  if (n === null) return ""
  const options: Intl.NumberFormatOptions =
    typeof decimals === "number"
      ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
      : { maximumFractionDigits: 2 }
  return new Intl.NumberFormat("en-US", options).format(n)
}

/**
 * `runningBalance(rows, amountKey = "amount", startingBalance = 0)` —
 * returns a NEW array of rows, each augmented with a `balance` field that is
 * the cumulative sum of `amountKey` up to and including that row. Non-numeric
 * amounts are treated as 0 so the running total never breaks. Null/undefined
 * input returns an empty array.
 */
export function runningBalance(
  rows: unknown,
  amountKey = "amount",
  startingBalance = 0
): Array<Record<string, unknown>> {
  if (!Array.isArray(rows)) return []
  let balance = toNumber(startingBalance) ?? 0
  return rows.map((row) => {
    const record = row && typeof row === "object" ? (row as Record<string, unknown>) : {}
    const amount = toNumber(record[amountKey]) ?? 0
    balance += amount
    return { ...record, balance }
  })
}

/** All filters keyed by the name they're registered under in the Nunjucks env. */
export const REPORT_STUDIO_FILTERS: Record<string, (...args: never[]) => unknown> = {
  currency: currency as (...args: never[]) => unknown,
  date: dateFilter as (...args: never[]) => unknown,
  number: number as (...args: never[]) => unknown,
  runningBalance: runningBalance as (...args: never[]) => unknown,
}
