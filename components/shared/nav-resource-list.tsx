"use client"

import Link from "next/link"

import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar"
import { HugeiconsIcon } from "@hugeicons/react"
import { MoreHorizontalCircle01Icon } from "@hugeicons/core-free-icons"

type ResourceListItem = {
    name: string
    url: string
    icon?: React.ReactNode
}

export function NavResourceList({
    title,
    items,
    moreHref,
    moreLabel,
}: {
    title: string
    items: ResourceListItem[]
    moreHref: string
    moreLabel: string
}) {
    return (
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel>{title}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.name}>
                        <SidebarMenuButton asChild tooltip={item.name}>
                            <Link href={item.url}>
                                <span>{item.name}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                    <SidebarMenuButton asChild className="text-sidebar-foreground/70">
                        <Link href={moreHref}>
                            <HugeiconsIcon icon={MoreHorizontalCircle01Icon} strokeWidth={2} />
                            <span>More {moreLabel}</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarGroup>
    )
}