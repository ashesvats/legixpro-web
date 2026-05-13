import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { FileNodeItem } from '@/lib/files/file-types';

type FileDetailsPanelProps = {
    node: FileNodeItem | null;
};

export function FileDetailsPanel({ node }: FileDetailsPanelProps) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
                {node ? (
                    <>
                        <div><span className="text-muted-foreground">Name:</span> {node.name}</div>
                        <div><span className="text-muted-foreground">Type:</span> {node.type}</div>
                        <div><span className="text-muted-foreground">Status:</span> {node.status}</div>
                        <div><span className="text-muted-foreground">Uploaded by:</span> {node.uploadedBy?.displayName ?? '-'}</div>
                        <div><span className="text-muted-foreground">Updated:</span> {node.updatedAt.toLocaleString()}</div>
                    </>
                ) : (
                    <p className="text-muted-foreground">Select a folder or file to inspect details.</p>
                )}
            </CardContent>
        </Card>
    );
}
