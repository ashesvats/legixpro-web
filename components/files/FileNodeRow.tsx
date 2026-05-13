import Link from 'next/link';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { FileNodeActions } from '@/components/files/FileNodeActions';
import {
    TableCell,
    TableRow,
} from '@/components/ui/table';
import type { FileNodeItem } from '@/lib/files/file-types';

type FileNodeRowProps = {
    node: FileNodeItem;
};

function formatBytes(bytes: number | null): string {
    if (!bytes || bytes <= 0) {
        return '-';
    }

    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }

    return `${value.toFixed(value < 10 && unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
}

function formatDate(date: Date): string {
    return format(date, 'MMM d, yyyy p');
}

export function FileNodeRow({ node }: FileNodeRowProps) {
    return (
        <TableRow>
            <TableCell className="font-medium">
                {node.type === 'FOLDER' ? (
                    <Link className="text-primary hover:underline" href={`/files/${node.id}`}>
                        {node.name}
                    </Link>
                ) : (
                    node.name
                )}
            </TableCell>
            <TableCell>{node.type}</TableCell>
            <TableCell>{node.uploadedBy?.displayName ?? '-'}</TableCell>
            <TableCell>{formatDate(node.updatedAt)}</TableCell>
            <TableCell>{formatBytes(node.sizeBytes)}</TableCell>
            <TableCell>
                <Badge variant="outline">
                    {node.accessSummary.allowRules} allow / {node.accessSummary.denyRules} deny
                </Badge>
            </TableCell>
            <TableCell>
                <FileNodeActions node={node} />
            </TableCell>
        </TableRow>
    );
}
