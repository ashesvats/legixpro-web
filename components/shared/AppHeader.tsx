import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Notification01Icon } from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarBadge } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { AuthSession } from "@/lib/auth.types";

type AppHeaderProps = {
    session: AuthSession;
};

function getDisplayName(session: AuthSession) {
    const { firstName, lastName, email } = session.user;
    const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();

    return fullName || email;
}

function getInitials(session: AuthSession) {
    const { firstName, lastName, email } = session.user;
    const initials = [firstName, lastName]
        .filter(Boolean)
        .map((value) => value?.charAt(0).toUpperCase())
        .join("");

    if (initials) {
        return initials.slice(0, 2);
    }

    return email.slice(0, 2).toUpperCase();
}

export function AppHeader({ session }: AppHeaderProps) {
    const displayName = getDisplayName(session);
    const primaryRole = session.roles[0] ?? "Workspace user";

    return (
        <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
            <div className="flex w-full items-center justify-between gap-4 px-4 py-3">
                <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-primary-foreground">
                        LP
                    </div>
                    <div className="flex min-w-0 flex-col">
                        <span className="font-heading text-base font-medium text-foreground">LedgixPro</span>
                        <span className="truncate text-sm text-muted-foreground">Bank statement workspace</span>
                    </div>
                </Link>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        aria-label="Notifications"
                        className="relative inline-flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <HugeiconsIcon icon={Notification01Icon} size={18} />
                        <span className="absolute right-2 top-2 size-2 rounded-full bg-destructive" />
                    </button>

                    <div className="flex items-center gap-3 rounded-full border bg-card px-2.5 py-1.5">
                        <div className="hidden min-w-0 text-right sm:flex sm:flex-col">
                            <span className="truncate text-sm font-medium text-foreground">{displayName}</span>
                            <div className="flex justify-end">
                                <Badge variant="secondary">{primaryRole}</Badge>
                            </div>
                        </div>
                        <Avatar size="lg">
                            <AvatarFallback>{getInitials(session)}</AvatarFallback>
                            <AvatarBadge className="bg-emerald-500" />
                        </Avatar>
                    </div>
                </div>
            </div>
        </header>
    );
}