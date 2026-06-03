export type FilePickerAccept = string | readonly string[];

export type FilePickerOptions = {
    accept?: FilePickerAccept;
    capture?: 'user' | 'environment';
    directory?: boolean;
    disabled?: boolean;
    fileTypes?: FilePickerAccept;
    maxFiles?: number;
    multiple?: boolean;
    onlyFolder?: boolean;
};

export type SelectedFile = {
    extension: string | null;
    file: File;
    lastModified: number;
    mimeType: string;
    name: string;
    relativePath: string | null;
    sizeBytes: number;
};

type FileWithRelativePath = File & {
    webkitRelativePath?: string;
};

function getExtension(fileName: string): string | null {
    const lastDotIndex = fileName.lastIndexOf('.');
    if (lastDotIndex <= 0 || lastDotIndex === fileName.length - 1) {
        return null;
    }

    return fileName.slice(lastDotIndex + 1).toLowerCase();
}

function getRelativePath(file: File): string | null {
    const relativePath = (file as FileWithRelativePath).webkitRelativePath?.trim();
    return relativePath && relativePath.length > 0 ? relativePath : null;
}

function isDirectoryMode(options: FilePickerOptions): boolean {
    return Boolean(options.directory || options.onlyFolder);
}

export function normalizeFilePickerAccept(accept?: FilePickerAccept, fileTypes?: FilePickerAccept): string {
    const value = accept ?? fileTypes;
    if (!value) {
        return '';
    }

    return typeof value === 'string' ? value : value.join(',');
}

function normalizeSelectedFile(file: File): SelectedFile {
    return {
        extension: getExtension(file.name),
        file,
        lastModified: file.lastModified,
        mimeType: file.type,
        name: file.name,
        relativePath: getRelativePath(file),
        sizeBytes: file.size,
    };
}

function buildFileInput(options: FilePickerOptions): HTMLInputElement {
    const input = document.createElement('input');
    const directoryMode = isDirectoryMode(options);
    input.type = 'file';
    input.accept = normalizeFilePickerAccept(options.accept, options.fileTypes);
    input.multiple = Boolean(options.multiple || directoryMode);

    if (options.capture) {
        input.capture = options.capture;
    }

    if (directoryMode) {
        input.setAttribute('directory', '');
        input.setAttribute('webkitdirectory', '');
    }

    input.style.opacity = '0';
    input.style.pointerEvents = 'none';
    input.style.position = 'fixed';
    input.style.inset = '0';

    return input;
}

export async function openBrowserFileDialog(options: FilePickerOptions = {}): Promise<SelectedFile[]> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
        throw new Error('File picker is only available in the browser.');
    }

    if (options.disabled) {
        return [];
    }

    return new Promise<SelectedFile[]>((resolve, reject) => {
        const input = buildFileInput(options);
        let settled = false;

        const cleanup = () => {
            window.removeEventListener('focus', handleWindowFocus);
            input.removeEventListener('change', handleChange);
            input.remove();
        };

        const finish = (selectedFiles: SelectedFile[]) => {
            if (settled) {
                return;
            }

            settled = true;
            cleanup();
            resolve(selectedFiles);
        };

        const fail = (error: unknown) => {
            if (settled) {
                return;
            }

            settled = true;
            cleanup();
            reject(error instanceof Error ? error : new Error('Unable to read selected files.'));
        };

        const handleChange = () => {
            try {
                const selectedFiles = Array.from(input.files ?? []).map((file) => normalizeSelectedFile(file));
                if (options.maxFiles && selectedFiles.length > options.maxFiles) {
                    fail(new Error(`You can select up to ${options.maxFiles} files.`));
                    return;
                }

                finish(selectedFiles);
            } catch (error) {
                fail(error);
            }
        };

        const handleWindowFocus = () => {
            window.setTimeout(() => {
                if (!settled && (!input.files || input.files.length === 0)) {
                    finish([]);
                }
            }, 0);
        };

        input.addEventListener('change', handleChange, { once: true });
        window.addEventListener('focus', handleWindowFocus, { once: true });
        document.body.appendChild(input);
        input.click();
    });
}
