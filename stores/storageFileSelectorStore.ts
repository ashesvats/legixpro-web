import { create } from 'zustand';
import type { StorageFileSelectorItem } from '@/lib/files/file-types';

export type StorageFileSelectorOptions = {
  title?: string;
  description?: string;
  allowedExtensions?: string[];
  allowedMimeTypes?: string[];
  allowFolderSelection?: boolean;
  basePath?: string;
  recentOnly?: boolean;
  confirmLabel?: string;
  onSelect?: (item: StorageFileSelectorItem) => void;
};

type StorageFileSelectorStoreState = {
  isOpen: boolean;
  options: StorageFileSelectorOptions;
  openStorageFileSelector: (options?: StorageFileSelectorOptions) => void;
  closeStorageFileSelector: () => void;
  selectStorageFile: (item: StorageFileSelectorItem) => void;
};

const initialOptions: StorageFileSelectorOptions = {
  allowFolderSelection: false,
};

export const useStorageFileSelectorStore = create<StorageFileSelectorStoreState>((set, get) => ({
  isOpen: false,
  options: initialOptions,
  openStorageFileSelector: (options = {}) => set({ isOpen: true, options: { ...initialOptions, ...options } }),
  closeStorageFileSelector: () => set({ isOpen: false, options: initialOptions }),
  selectStorageFile: (item) => {
    get().options.onSelect?.(item);
    set({ isOpen: false, options: initialOptions });
  },
}));

export function openStorageFileSelector(options?: StorageFileSelectorOptions): void {
  useStorageFileSelectorStore.getState().openStorageFileSelector(options);
}
