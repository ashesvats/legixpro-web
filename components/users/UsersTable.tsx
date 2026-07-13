'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { assignRole, createRole, createUser, removeRole, toggleUserStatus } from '@/app/actions/user_actions';
import type { PermissionListItem, RoleListItem, UserListItem } from '@/app/actions/user_actions';
import {
    Search01Icon,
    User02Icon,
    Cancel01Icon,
    Alert02Icon,
    Tick02Icon,
    Add01Icon,
    SecurityLockIcon,
    MoreVerticalIcon,
    PowerOffIcon,
    Settings01Icon,
    UserGroup02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

// ─── Add User Dialog ──────────────────────────────────────────────────────────

type AddUserDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    roles: RoleListItem[];
};

export function AddUserDialog({ open, onOpenChange, roles }: AddUserDialogProps) {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [password, setPassword] = useState('');
    const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        const result = await createUser({
            email,
            password,
            firstName: firstName || undefined,
            lastName: lastName || undefined,
            roleIds: selectedRoleIds,
        });

        setIsLoading(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        setEmail('');
        setFirstName('');
        setLastName('');
        setPassword('');
        setSelectedRoleIds([]);
        router.refresh();
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-120">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <HugeiconsIcon icon={User02Icon} size={18} />
                        Add New User
                    </DialogTitle>
                    <DialogDescription>
                        Create a new account and optionally assign roles.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error && (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Unable to create user</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="add-firstName">First name</Label>
                            <Input
                                id="add-firstName"
                                placeholder="Jane"
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="add-lastName">Last name</Label>
                            <Input
                                id="add-lastName"
                                placeholder="Smith"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="add-email">Email</Label>
                        <Input
                            id="add-email"
                            type="email"
                            placeholder="jane@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="add-password">Password</Label>
                        <Input
                            id="add-password"
                            type="password"
                            placeholder="Min. 8 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    {roles.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <Label>Roles</Label>
                            <ToggleGroup
                                type="multiple"
                                variant="outline"
                                spacing={1}
                                value={selectedRoleIds}
                                onValueChange={setSelectedRoleIds}
                                className="flex w-full flex-wrap"
                            >
                                {roles.map((role) => {
                                    return (
                                        <ToggleGroupItem
                                            key={role.id}
                                            value={role.id}
                                            size="sm"
                                        >
                                            {selectedRoleIds.includes(role.id) && (
                                                <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                                            )}
                                            {role.name}
                                        </ToggleGroupItem>
                                    );
                                })}
                            </ToggleGroup>
                        </div>
                    )}

                    <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? 'Creating…' : 'Create User'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

type CreateRoleDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    permissions: PermissionListItem[];
};

function CreateRoleDialog({ open, onOpenChange, permissions }: CreateRoleDialogProps) {
    const router = useRouter();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError(null);
        setIsLoading(true);

        const result = await createRole({
            name,
            description: description || undefined,
            permissionIds: selectedPermissionIds,
        });

        setIsLoading(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        setName('');
        setDescription('');
        setSelectedPermissionIds([]);
        router.refresh();
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <HugeiconsIcon icon={SecurityLockIcon} size={18} />
                        Create Role
                    </DialogTitle>
                    <DialogDescription>
                        Define a reusable role and attach the permissions that should be granted to assigned users.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error && (
                        <Alert variant="destructive">
                            <HugeiconsIcon icon={Alert02Icon} />
                            <AlertTitle>Unable to create role</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="role-name">Role name</Label>
                            <Input
                                id="role-name"
                                placeholder="Operations Manager"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                required
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="role-description">Description</Label>
                            <Input
                                id="role-description"
                                placeholder="Can manage users and review reports"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label>Permissions</Label>
                        <ToggleGroup
                            type="multiple"
                            variant="outline"
                            spacing={1}
                            value={selectedPermissionIds}
                            onValueChange={setSelectedPermissionIds}
                            className="flex w-full flex-wrap"
                        >
                            {permissions.map((permission) => (
                                <ToggleGroupItem key={permission.id} value={permission.id} size="sm">
                                    {selectedPermissionIds.includes(permission.id) && (
                                        <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                                    )}
                                    {permission.name}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                        <p className="text-xs text-muted-foreground">
                            Select one or more permissions to include in this role.
                        </p>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? 'Creating…' : 'Create role'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

// ─── Manage Roles Dialog ──────────────────────────────────────────────────────

type ManageRolesDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    user: UserListItem;
    allRoles: RoleListItem[];
};

export function ManageRolesDialog({ open, onOpenChange, user, allRoles }: ManageRolesDialogProps) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const assignedIds = new Set(user.roles.map((r) => r.id));

    const handleToggle = async (roleId: string, currently: boolean) => {
        setIsLoading(roleId);
        setError(null);

        const action = currently ? removeRole : assignRole;
        const result = await action({ userId: user.id, roleId });

        setIsLoading(null);
        if (!result.success) {
            setError(result.error);
            return;
        }

        router.refresh();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Manage Roles</DialogTitle>
                    <DialogDescription>
                        {user.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : user.email}
                    </DialogDescription>
                </DialogHeader>

                {error && (
                    <Alert variant="destructive">
                        <HugeiconsIcon icon={Alert02Icon} />
                        <AlertTitle>Role update failed</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                <div className="flex flex-col gap-2">
                    {allRoles.map((role) => {
                        const assigned = assignedIds.has(role.id);
                        const loading = isLoading === role.id;
                        return (
                            <div
                                key={role.id}
                                className="flex items-center justify-between gap-4 rounded-xl border bg-card px-4 py-3"
                            >
                                <div className="text-left">
                                    <p className="font-medium">{role.name}</p>
                                    {role.description && (
                                        <p className="text-xs text-muted-foreground">{role.description}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {assigned && (
                                        <Badge variant="secondary">Assigned</Badge>
                                    )}
                                    <Button
                                        size="sm"
                                        variant={assigned ? 'secondary' : 'outline'}
                                        disabled={loading}
                                        onClick={() => handleToggle(role.id, assigned)}
                                    >
                                        <HugeiconsIcon
                                            icon={assigned ? Cancel01Icon : Add01Icon}
                                            data-icon="inline-start"
                                        />
                                        {loading ? 'Updating…' : assigned ? 'Remove' : 'Assign'}
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ─── Users Table (Client) ─────────────────────────────────────────────────────

type UsersTableProps = {
    users: UserListItem[];
    roles: RoleListItem[];
    permissions: PermissionListItem[];
};

export function UsersTable({ users, roles, permissions }: UsersTableProps) {
    const router = useRouter();
    const [addOpen, setAddOpen] = useState(false);
    const [createRoleOpen, setCreateRoleOpen] = useState(false);
    const [manageUser, setManageUser] = useState<UserListItem | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [userSearch, setUserSearch] = useState('');
    const [roleSearch, setRoleSearch] = useState('');

    const filteredUsers = useMemo(() => {
        const query = userSearch.trim().toLowerCase();
        if (!query) {
            return users;
        }

        return users.filter((user) => {
            const roleNames = user.roles.map((role) => role.name).join(' ').toLowerCase();
            return [
                getUserDisplayName(user).toLowerCase(),
                user.email.toLowerCase(),
                roleNames,
                user.isActive ? 'active' : 'inactive',
            ].some((value) => value.includes(query));
        });
    }, [userSearch, users]);

    const filteredRoles = useMemo(() => {
        const query = roleSearch.trim().toLowerCase();
        if (!query) {
            return roles;
        }

        return roles.filter((role) => {
            const permissionNames = role.permissions.map((permission) => permission.name).join(' ').toLowerCase();
            return [
                role.name.toLowerCase(),
                role.description?.toLowerCase() ?? '',
                permissionNames,
            ].some((value) => value.includes(query));
        });
    }, [roleSearch, roles]);

    const handleToggleStatus = async (user: UserListItem) => {
        setTogglingId(user.id);
        setError(null);

        const result = await toggleUserStatus({ userId: user.id, isActive: !user.isActive });

        setTogglingId(null);

        if (!result.success) {
            setError(result.error);
            return;
        }

        router.refresh();
    };

    return (
        <>
            <Tabs defaultValue="users" className="gap-4">
                <TabsList>
                    <TabsTrigger value="users">
                        <HugeiconsIcon icon={UserGroup02Icon} />
                        Users
                    </TabsTrigger>
                    <TabsTrigger value="roles">
                        <HugeiconsIcon icon={SecurityLockIcon} />
                        Roles
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="users">
                    <section className="flex flex-col gap-4">
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1">
                                <CardTitle>Users</CardTitle>
                                <CardDescription>
                                    Search, add, and assign roles to user accounts from one table.
                                </CardDescription>
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                                <Button onClick={() => setAddOpen(true)}>
                                    <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                                    Add user
                                </Button>
                                <div className="relative w-full">
                                    <HugeiconsIcon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" size={16} />
                                    <Input
                                        value={userSearch}
                                        onChange={(event) => setUserSearch(event.target.value)}
                                        placeholder="Search users, email, role, or status"
                                        className="pl-9 sm:w-80"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3 py-2">
                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">User directory</p>
                                <Badge variant="outline">{filteredUsers.length} records</Badge>
                            </div>

                            {error && (
                                <Alert variant="destructive">
                                    <HugeiconsIcon icon={Alert02Icon} />
                                    <AlertTitle>Account update failed</AlertTitle>
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>User</TableHead>
                                        <TableHead>Roles</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Joined</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredUsers.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                                                No users match the current search.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredUsers.map((user) => (
                                            <TableRow key={user.id}>
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <UserAvatar user={user} />
                                                        <div className="flex flex-col gap-0.5">
                                                            <p className="font-medium text-foreground">
                                                                {getUserDisplayName(user)}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground">{user.email}</p>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-wrap gap-2">
                                                        {user.roles.length === 0 ? (
                                                            <Badge variant="outline">No roles</Badge>
                                                        ) : (
                                                            user.roles.map((role) => (
                                                                <Badge key={role.id} variant="secondary">{role.name}</Badge>
                                                            ))
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={user.isActive ? 'default' : 'secondary'}>
                                                        {user.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    {new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(user.createdAt)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button size="icon" variant="ghost" aria-label="Open row actions">
                                                                <HugeiconsIcon icon={MoreVerticalIcon} />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="w-56">
                                                            <DropdownMenuLabel>Row actions</DropdownMenuLabel>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuGroup>
                                                                <DropdownMenuItem onSelect={() => setManageUser(user)}>
                                                                    <HugeiconsIcon icon={Settings01Icon} />
                                                                    Manage roles
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onSelect={() => handleToggleStatus(user)}
                                                                    disabled={togglingId === user.id}
                                                                >
                                                                    <HugeiconsIcon icon={PowerOffIcon} />
                                                                    {togglingId === user.id
                                                                        ? 'Updating…'
                                                                        : user.isActive
                                                                            ? 'Deactivate user'
                                                                            : 'Activate user'}
                                                                </DropdownMenuItem>
                                                            </DropdownMenuGroup>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                </TabsContent>

                <TabsContent value="roles">
                    <Card>
                        <CardHeader className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1">
                                <CardTitle>Roles</CardTitle>
                                <CardDescription>
                                    Create reusable roles with permissions and assign them to users from the Users tab.
                                </CardDescription>
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                                <Button onClick={() => setCreateRoleOpen(true)}>
                                    <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                                    Create role
                                </Button>
                                <div className="relative w-full">
                                    <HugeiconsIcon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" size={16} />
                                    <Input
                                        value={roleSearch}
                                        onChange={(event) => setRoleSearch(event.target.value)}
                                        placeholder="Search roles or permissions"
                                        className="pl-9 sm:w-80"
                                    />
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {filteredRoles.length === 0 ? (
                                <div className="rounded-xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
                                    No roles match the current search.
                                </div>
                            ) : (
                                <div className="grid gap-4 lg:grid-cols-2">
                                    {filteredRoles.map((role) => (
                                        <div key={role.id} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex flex-col gap-1">
                                                    <p className="font-medium text-foreground">{role.name}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {role.description || 'No description provided.'}
                                                    </p>
                                                </div>
                                                <Badge variant="outline">{role.userCount} users</Badge>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                                    Permissions
                                                </p>
                                                <div className="flex flex-wrap gap-2">
                                                    {role.permissions.map((permission) => (
                                                        <Badge key={permission.id} variant="secondary">{permission.name}</Badge>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            <AddUserDialog open={addOpen} onOpenChange={setAddOpen} roles={roles} />
            <CreateRoleDialog open={createRoleOpen} onOpenChange={setCreateRoleOpen} permissions={permissions} />

            {manageUser && (
                <ManageRolesDialog
                    open={!!manageUser}
                    onOpenChange={(open) => { if (!open) setManageUser(null); }}
                    user={manageUser}
                    allRoles={roles}
                />
            )}
        </>
    );
}

// ─── User Avatar ──────────────────────────────────────────────────────────────

function UserAvatar({ user }: { user: UserListItem }) {
    const initials = getUserDisplayName(user)
        .split(' ')
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();

    return (
        <Avatar>
            <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
    );
}

function getUserDisplayName(user: UserListItem) {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();

    return fullName || user.email;
}
