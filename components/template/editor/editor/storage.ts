export type TemplateDraft = {
  source: string;
  dataSource: string;
};

export type TemplateStorageAdapter = {
  load: () => TemplateDraft | null;
  save: (draft: TemplateDraft) => void;
  clear: () => void;
};

const sourceKey = "legixpro.templateEditor.source";
const dataKey = "legixpro.templateEditor.data";

export const localStorageTemplateAdapter: TemplateStorageAdapter = {
  load() {
    if (typeof window === "undefined") {
      return null;
    }

    const source = window.localStorage.getItem(sourceKey);
    const dataSource = window.localStorage.getItem(dataKey);

    if (!source && !dataSource) {
      return null;
    }

    return { source: source ?? "", dataSource: dataSource ?? "" };
  },
  save(draft) {
    window.localStorage.setItem(sourceKey, draft.source);
    window.localStorage.setItem(dataKey, draft.dataSource);
  },
  clear() {
    window.localStorage.removeItem(sourceKey);
    window.localStorage.removeItem(dataKey);
  },
};
