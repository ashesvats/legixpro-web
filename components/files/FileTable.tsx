import {
    Table,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { FileNodeRow } from '@/components/files/FileNodeRow';
import type { FileNodeItem } from '@/lib/files/file-types';

type FileTableProps = {
    nodes: FileNodeItem[];
};

export function FileTable({ nodes }: FileTableProps) {
    if (nodes.length === 0) {
        return (
            <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                No files or folders in this location yet.
            </div>
        );
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Uploaded by</TableHead>
                    <TableHead>Updated at</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Access summary</TableHead>
                    <TableHead>Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {nodes.map((node) => (
                    <FileNodeRow key={node.id} node={node} />
                ))}
            </TableBody>
        </Table>
    );
}
