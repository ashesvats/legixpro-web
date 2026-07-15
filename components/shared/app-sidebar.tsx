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
  Database01Icon,
  File01Icon,
  TransactionIcon,
  CodeFolderIcon,
} from "@hugeicons/core-free-icons"

type AppSidebarUser = {
  name: string
  email: string
  avatar: string
}

const data = {
  teams: [
    {
      name: "LedgixPro",
      logo: (
        <HugeiconsIcon icon={LayoutBottomIcon} strokeWidth={2} />
      ),
      plan: "Statement Ops",
    },
    {
      name: "Demo Bank",
      logo: (
        <HugeiconsIcon icon={AudioWave01Icon} strokeWidth={2} />
      ),
      plan: "Current/Savings",
    },
    {
      name: "Sandbox",
      logo: (
        <HugeiconsIcon icon={CommandIcon} strokeWidth={2} />
      ),
      plan: "Demo",
    },
  ],
  navMain: [
    {
      title: "Master",
      icon: (
        <HugeiconsIcon icon={Database01Icon} strokeWidth={2} />
      ),
      items: [
        {
          title: "Customers",
          url: "/customers",
          icon: (
            <HugeiconsIcon icon={UserMultiple02Icon} strokeWidth={2} />
          ),
        },
        {
          title: "Transactions",
          url: "/transactions",
          icon: (
            <HugeiconsIcon icon={TransactionIcon} strokeWidth={2} />
          ),
        },
      ],
    },
    {
      title: "Files",
      url: "/files",
      icon: (
        <HugeiconsIcon icon={File01Icon} strokeWidth={2} />
      ),
    },
    {
      title: "Report Studio",
      url: "/report-studio",
      icon: (
        <HugeiconsIcon icon={CodeFolderIcon} strokeWidth={2} />
      ),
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

export function AppSidebar({
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & { user: AppSidebarUser }) {
  return (
    <Sidebar
      collapsible="icon"
      variant="sidebar"
      {...props}
    >
      <SidebarHeader >
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter className="px-3 pb-3 pt-2">
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
