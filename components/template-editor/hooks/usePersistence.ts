'use client';

import { useEffect } from 'react';
import { useTemplateStore } from '../stores/useTemplateStore';
import type { Template } from '../schemas/template.schema';

const STORAGE_KEY = 'legixpro_template_editor_draft';

export function usePersistence() {
  const { template, initTemplate } = useTemplateStore();

  // Load from localStorage on mount
  useEffect(() => {
    if (template !== null) return; // already initialized
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Template;
        initTemplate(parsed);
      }
    } catch {
      // corrupted data — ignore
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist to localStorage whenever template changes
  useEffect(() => {
    if (!template) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(template));
    } catch {
      // storage quota exceeded — ignore
    }
  }, [template]);

  const clearPersistedState = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return { clearPersistedState };
}
