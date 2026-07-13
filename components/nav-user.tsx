"use client"

import Link from "next/link"

import { logout } from "@/app/actions/auth_actions"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { HugeiconsIcon } from "@hugeicons/react"
import { LogoutIcon, Settings01Icon } from "@hugeicons/core-free-icons"

export function NavUser({
  user: _user,
}: {
  user: {
    name: string
    email: string
    avatar: string
  }
}) {
  void _user

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton asChild tooltip="Settings">
          <Link href="/settings">
            <HugeiconsIcon icon={Settings01Icon} strokeWidth={2} />
            <span>Settings</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <form action={logout}>
          <SidebarMenuButton type="submit" tooltip="Log out">
            <HugeiconsIcon icon={LogoutIcon} strokeWidth={2} />
            <span>Log out</span>
          </SidebarMenuButton>
        </form>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
