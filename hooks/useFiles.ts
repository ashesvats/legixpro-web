'use client';

import { useCallback, useState } from 'react';
import { uploadFileAction } from '@/app/actions/file_actions';
import { openBrowserFileDialog, type FilePickerOptions, type SelectedFile } from '@/lib/files/file-browser-service';

export type UseFilesOptions = FilePickerOptions & {
    uploadFolderId?: string;
};

export type UploadSelectedFilesResult =
    | { success: true; uploadedIds: string[] }
    | { success: false; error: string; uploadedIds: string[] };

function toErrorMessage(error: unknown, fallbackMessage: string): string {
    if (error instanceof Error && error.message) {
        return error.message;
    }

    return fallbackMessage;
}

export function useFiles(options: UseFilesOptions = {}) {
    const [files, setFiles] = useState<SelectedFile[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isPicking, setIsPicking] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const openPicker = useCallback(
        async (overrides: Partial<UseFilesOptions> = {}) => {
            setError(null);
            setIsPicking(true);

            try {
                const selectedFiles = await openBrowserFileDialog({
                    ...options,
                    ...overrides,
                });

                setFiles(selectedFiles);
                return selectedFiles;
            } catch (pickerError) {
                const message = toErrorMessage(pickerError, 'Unable to open the file picker.');
                setError(message);
                return [];
            } finally {
                setIsPicking(false);
            }
        },
        [options],
    );

    const clearFiles = useCallback(() => {
        setFiles([]);
        setError(null);
    }, []);

    const uploadFiles = useCallback(
        async (folderId?: string): Promise<UploadSelectedFilesResult> => {
            const targetFolderId = folderId ?? options.uploadFolderId;

            if (!targetFolderId) {
                const message = 'A target folder is required to upload files.';
                setError(message);
                return {
                    success: false,
                    error: message,
                    uploadedIds: [],
                };
            }

            if (files.length === 0) {
                const message = 'Select at least one file before uploading.';
                setError(message);
                return {
                    success: false,
                    error: message,
                    uploadedIds: [],
                };
            }

            setError(null);
            setIsUploading(true);

            const uploadedIds: string[] = [];

            try {
                for (const selectedFile of files) {
                    const formData = new FormData();
                    formData.set('folderId', targetFolderId);
                    formData.set('file', selectedFile.file);

                    const result = await uploadFileAction(formData);
                    if (!result.success) {
                        setError(result.error);
                        return {
                            success: false,
                            error: result.error,
                            uploadedIds,
                        };
                    }

                    uploadedIds.push(result.data.id);
                }

                return {
                    success: true,
                    uploadedIds,
                };
            } catch (uploadError) {
                const message = toErrorMessage(uploadError, 'Unable to upload the selected files.');
                setError(message);
                return {
                    success: false,
                    error: message,
                    uploadedIds,
                };
            } finally {
                setIsUploading(false);
            }
        },
        [files, options.uploadFolderId],
    );

    return {
        clearFiles,
        error,
        files,
        hasSelection: files.length > 0,
        isPicking,
        isUploading,
        openPicker,
        setFiles,
        uploadFiles,
    };
}
