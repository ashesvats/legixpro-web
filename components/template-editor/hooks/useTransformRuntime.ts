'use client';

import { useCallback, useRef } from 'react';
import type { TransformInput, TransformResult } from '../schemas/transform.schema';

type PendingResolve = (result: TransformResult) => void;

export function useTransformRuntime() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Map<string, PendingResolve>>(new Map());
  const callIdRef = useRef(0);

  const getWorker = useCallback((): Worker | null => {
    if (typeof window === 'undefined') return null;
    if (!workerRef.current) {
      try {
        workerRef.current = new Worker(
          new URL('../runtime/transformWorker.ts', import.meta.url),
          { type: 'module' }
        );
        workerRef.current.onmessage = (event: MessageEvent) => {
          const { callId, result } = event.data as { callId: string; result: TransformResult };
          const resolve = pendingRef.current.get(callId);
          if (resolve) {
            pendingRef.current.delete(callId);
            resolve(result);
          }
        };
      } catch {
        return null;
      }
    }
    return workerRef.current;
  }, []);

  const runTransform = useCallback(
    (input: TransformInput, timeout = 5000): Promise<TransformResult> => {
      return new Promise((resolve) => {
        const worker = getWorker();
        if (!worker) {
          resolve({
            success: false,
            error: 'Web Worker not available',
            errorType: 'RUNTIME_ERROR',
          });
          return;
        }

        const callId = `call_${callIdRef.current++}`;
        pendingRef.current.set(callId, resolve);

        // Fallback timeout in case worker doesn't respond
        const timeoutId = setTimeout(() => {
          if (pendingRef.current.has(callId)) {
            pendingRef.current.delete(callId);
            resolve({
              success: false,
              error: `Transform timed out after ${timeout}ms`,
              errorType: 'TRANSFORM_TIMEOUT',
            });
          }
        }, timeout + 500);

        worker.postMessage({ callId, input, timeout });

        // Clean up timeout if worker responds
        const originalResolve = resolve;
        pendingRef.current.set(callId, (result) => {
          clearTimeout(timeoutId);
          originalResolve(result);
        });
      });
    },
    [getWorker]
  );

  const terminateWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    pendingRef.current.clear();
  }, []);

  return { runTransform, terminateWorker };
}
