'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { grantFileAccessAction, revokeFileAccessAction } from '@/app/actions/file_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { FileAccessRuleView } from '@/lib/files/file-types';

type FilePermissionsDialogProps = {
    fileNodeId: string;
    initialRules: FileAccessRuleView[];
    users: Array<{ id: string; email: string }>;
    roles: Array<{ id: string; name: string }>;
};

const CAPABILITY_OPTIONS = [
    { value: 'canView', label: 'View' },
    { value: 'canUpload', label: 'Upload' },
    { value: 'canDownload', label: 'Download' },
    { value: 'canDelete', label: 'Delete' },
    { value: 'canManage', label: 'Manage' },
] as const;

export function FilePermissionsDialog({ fileNodeId, initialRules, users, roles }: FilePermissionsDialogProps) {
    const router = useRouter();
    const [rules, setRules] = useState(initialRules);
    const [effect, setEffect] = useState<'ALLOW' | 'DENY'>('ALLOW');
    const [principalType, setPrincipalType] = useState<'user' | 'role'>('user');
    const [principalId, setPrincipalId] = useState('');
    const [capabilities, setCapabilities] = useState<string[]>(['canView']);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const principalOptions = useMemo(() => {
        return principalType === 'user'
            ? users.map((item) => ({ value: item.id, label: item.email }))
            : roles.map((item) => ({ value: item.id, label: item.name }));
    }, [principalType, roles, users]);

    const handleCreateRule = async () => {
        setError(null);

        if (!principalId) {
            setError('Select a user or role.');
            return;
        }

        setIsSubmitting(true);

        const result = await grantFileAccessAction({
            fileNodeId,
            effect,
            userId: principalType === 'user' ? principalId : undefined,
            roleId: principalType === 'role' ? principalId : undefined,
            canView: capabilities.includes('canView'),
            canUpload: capabilities.includes('canUpload'),
            canDownload: capabilities.includes('canDownload'),
            canDelete: capabilities.includes('canDelete'),
            canManage: capabilities.includes('canManage'),
        });

        setIsSubmitting(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        setRules([result.data, ...rules]);
        setPrincipalId('');
        router.refresh();
    };

    const handleRevokeRule = async (ruleId: string) => {
        const result = await revokeFileAccessAction({ ruleId });
        if (!result.success) {
            setError(result.error);
            return;
        }

        setRules(rules.filter((rule) => rule.id !== ruleId));
        router.refresh();
    };

    return (
        <div className="space-y-4">
            {error && (
                <Alert variant="destructive">
                    <AlertTitle>Permission update failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Add rule</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="grid gap-3 md:grid-cols-3">
                        <Select value={principalType} onValueChange={(value) => setPrincipalType(value as 'user' | 'role')}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Principal type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="user">User</SelectItem>
                                <SelectItem value="role">Role</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={principalId} onValueChange={setPrincipalId}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder={principalType === 'user' ? 'Select user' : 'Select role'} />
                            </SelectTrigger>
                            <SelectContent>
                                {principalOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={effect} onValueChange={(value) => setEffect(value as 'ALLOW' | 'DENY')}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Effect" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALLOW">ALLOW</SelectItem>
                                <SelectItem value="DENY">DENY</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Capabilities</p>
                        <ToggleGroup type="multiple" variant="outline" value={capabilities} onValueChange={setCapabilities}>
                            {CAPABILITY_OPTIONS.map((option) => (
                                <ToggleGroupItem key={option.value} value={option.value}>{option.label}</ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    </div>

                    <Button onClick={handleCreateRule} disabled={isSubmitting}>
                        {isSubmitting ? 'Saving…' : 'Add access rule'}
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Current rules</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="mb-4 text-sm text-muted-foreground">
                        Direct rules on this node override inherited capabilities from parent folders. Inherited rows show their source and any capabilities already overridden closer to this node.
                    </p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Principal</TableHead>
                                <TableHead>Scope</TableHead>
                                <TableHead>Effect</TableHead>
                                <TableHead>Capabilities</TableHead>
                                <TableHead>Overrides</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rules.map((rule) => (
                                <TableRow key={rule.id}>
                                    <TableCell>{rule.user?.email ?? rule.role?.name ?? '-'}</TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant={rule.scope === 'EXPLICIT' ? 'default' : 'secondary'}>
                                                {rule.scope === 'EXPLICIT' ? 'Explicit' : 'Inherited'}
                                            </Badge>
                                            <span className="text-xs text-muted-foreground">
                                                from {rule.sourceNode.name}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell>{rule.effect}</TableCell>
                                    <TableCell>
                                        {rule.effectiveCapabilities.length > 0 ? rule.effectiveCapabilities.join(', ') : '-'}
                                    </TableCell>
                                    <TableCell>
                                        {rule.overriddenCapabilities.length > 0 ? (
                                            <span className="text-xs text-muted-foreground">
                                                Overridden: {rule.overriddenCapabilities.join(', ')}
                                            </span>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">Active</span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {rule.isRevokable ? (
                                            <Button variant="outline" size="sm" onClick={() => handleRevokeRule(rule.id)}>
                                                Revoke
                                            </Button>
                                        ) : (
                                            <Button asChild variant="outline" size="sm">
                                                <Link href={`/files/${rule.sourceNode.id}/permissions`}>Open source</Link>
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
