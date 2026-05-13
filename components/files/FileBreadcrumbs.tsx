import Link from 'next/link';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import type { FileNodePathItem } from '@/lib/files/file-types';

type FileBreadcrumbsProps = {
    path: FileNodePathItem[];
};

export function FileBreadcrumbs({ path }: FileBreadcrumbsProps) {
    return (
        <Breadcrumb>
            <BreadcrumbList>
                <BreadcrumbItem>
                    {path.length === 0 ? (
                        <BreadcrumbPage>Files</BreadcrumbPage>
                    ) : (
                        <BreadcrumbLink asChild>
                            <Link href="/files">Files</Link>
                        </BreadcrumbLink>
                    )}
                </BreadcrumbItem>
                {path.map((item, index) => {
                    const isLast = index === path.length - 1;
                    return (
                        <div key={item.id} className="flex items-center">
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                {isLast ? (
                                    <BreadcrumbPage>{item.name}</BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink asChild>
                                        <Link href={`/files/${item.id}`}>{item.name}</Link>
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                        </div>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
