"use client"

import * as React from "react"

import { NavMain } from "@/components/shared/nav-main"
import { NavUser } from "@/components/nav-user"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  LayoutBottomIcon,
  AudioWave01Icon,
  CommandIcon,
  Settings01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons"

// This is sample data.
const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  teams: [
    {
      name: "Acme Inc",
      logo: (
        <HugeiconsIcon icon={LayoutBottomIcon} strokeWidth={2} />
      ),
      plan: "Enterprise",
    },
    {
      name: "Acme Corp.",
      logo: (
        <HugeiconsIcon icon={AudioWave01Icon} strokeWidth={2} />
      ),
      plan: "Startup",
    },
    {
      name: "Evil Corp.",
      logo: (
        <HugeiconsIcon icon={CommandIcon} strokeWidth={2} />
      ),
      plan: "Free",
    },
  ],
  navMain: [
    {
      title: "Operations Modules",
      url: "/dashboard",
      icon: (
        <HugeiconsIcon icon={UserMultiple02Icon} strokeWidth={2} />
      ),
      isActive: true,
      items: [
        {
          title: "Users",
          url: "/users",
        },
        {
          title: "Customers",
          url: "/customers",
        },
        {
          title: "Statement templates",
          url: "/statement-template",
        },
        {
          title: "Transactions",
          url: "/transactions",
        },
        {
          title: "Files",
          url: "/files",
        },
      ],
    },
    {
      title: "Communication Templates",
      url: "/dashboard",
      icon: (
        <HugeiconsIcon icon={Settings01Icon} strokeWidth={2} />
      ),
      items: [
        {
          title: "Email Template",
          url: "/email-templates",
        },
        {
          title: "WhatsApp Template",
          url: "/whatsapp-templates",
        },
        {
          title: "SMS Template",
          url: "/sms-templates",
        },
      ],
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
