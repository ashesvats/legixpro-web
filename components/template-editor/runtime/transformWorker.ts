// Transform Worker — runs in a Web Worker context
// Executes transform functions in isolation with timeout support

interface TransformInput {
  transformId: string;
  input: unknown;
  globals: Record<string, string | number | boolean>;
}

interface WorkerMessage {
  callId: string;
  input: TransformInput;
  timeout: number;
  source: string;
}

interface TransformResult {
  success: boolean;
  output?: unknown;
  executionTimeMs?: number;
  error?: string;
  errorType?: string;
}

// Utility helpers exposed to transform functions
const utils = {
  formatCurrency: (value: number, currency = 'INR', locale = 'en-IN'): string => {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
  },
  formatDate: (value: string | number, locale = 'en-IN'): string => {
    return new Date(value).toLocaleDateString(locale);
  },
  toFixed: (value: number, digits = 2): string => value.toFixed(digits),
  capitalize: (value: string): string => value.charAt(0).toUpperCase() + value.slice(1),
};

self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { callId, input, timeout, source } = event.data;
  const startTime = Date.now();

  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    const result: TransformResult = {
      success: false,
      error: `Transform timed out after ${timeout}ms`,
      errorType: 'TRANSFORM_TIMEOUT',
    };
    self.postMessage({ callId, result });
  }, timeout);

  try {
    // Safely create and invoke the transform function
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function('input', 'globals', 'utils', source);
    const output = fn(input.input, input.globals, utils);

    if (!timedOut) {
      clearTimeout(timeoutId);
      const result: TransformResult = {
        success: true,
        output,
        executionTimeMs: Date.now() - startTime,
      };
      self.postMessage({ callId, result });
    }
  } catch (err) {
    if (!timedOut) {
      clearTimeout(timeoutId);
      const result: TransformResult = {
        success: false,
        error: err instanceof Error ? err.message : String(err),
        errorType: 'RUNTIME_ERROR',
      };
      self.postMessage({ callId, result });
    }
  }
};
