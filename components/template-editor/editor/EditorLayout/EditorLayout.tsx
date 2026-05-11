'use client';

import type { FC, ReactNode } from 'react';
import { EditorTopBar } from '../EditorTopBar/EditorTopBar';
import { ComponentPalette } from '../ComponentPalette/ComponentPalette';
import { EditorCanvas } from '../EditorCanvas/EditorCanvas';
import { PropertiesPanel } from '../PropertiesPanel/PropertiesPanel';

interface EditorLayoutProps {
    onSave?: () => void;
    onPreview?: () => void;
    data?: Record<string, unknown>;
    /** Optional slot to inject additional toolbars or announcements above the 3-col area */
    headerSlot?: ReactNode;
}

export const EditorLayout: FC<EditorLayoutProps> = ({
    onSave,
    onPreview,
    data,
    headerSlot,
}) => {
    return (
        <div className="flex flex-col h-screen w-full overflow-hidden bg-background font-sans">
            {headerSlot}
            <EditorTopBar onSave={onSave} onPreview={onPreview} />
            <div className="flex flex-1 min-h-0 overflow-hidden">
                <ComponentPalette />
                <EditorCanvas data={data} />
                <PropertiesPanel />
            </div>
        </div>
    );
};
