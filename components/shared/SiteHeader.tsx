import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

interface Breadcrumb {
    label: string
    href?: string
}

interface SiteHeaderProps {
    breadcrumbs?: Breadcrumb[]
    actions?: React.ReactNode
}

export function SiteHeader({ breadcrumbs = [], actions }: SiteHeaderProps) {
    return (
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
            <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
                <SidebarTrigger className="-ml-1" />
                <Separator
                    orientation="vertical"
                    className="mx-2 data-[orientation=vertical]:h-4"
                />
                <div className="flex flex-1 items-center gap-2">
                    {breadcrumbs.length > 0 ? (
                        breadcrumbs.map((crumb, index) => (
                            <div key={index} className="flex items-center gap-2">
                                {crumb.href ? (
                                    <a href={crumb.href} className="text-base font-medium hover:underline">
                                        {crumb.label}
                                    </a>
                                ) : (
                                    <span className="text-base font-medium">{crumb.label}</span>
                                )}
                                {index < breadcrumbs.length - 1 && (
                                    <span className="text-muted-foreground">/</span>
                                )}
                            </div>
                        ))
                    ) : (
                        <h1 className="text-base font-medium">Documents</h1>
                    )}
                </div>
                {actions && (
                    <div className="flex items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
        </header>
    )
}
