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
  LayoutTable01Icon,
  File01Icon,
  FilterHorizontalIcon,
  TransactionIcon,
  Flowchart01Icon,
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
      name: "Ledgix Pro",
      logo: (
        <HugeiconsIcon icon={LayoutBottomIcon} strokeWidth={2} />
      ),
      plan: "Enterprise",
    },
    {
      name: "Ledgix Pro",
      logo: (
        <HugeiconsIcon icon={AudioWave01Icon} strokeWidth={2} />
      ),
      plan: "Startup",
    },
    {
      name: "Go Futururm",
      logo: (
        <HugeiconsIcon icon={CommandIcon} strokeWidth={2} />
      ),
      plan: "Free",
    },
  ],
  navMain: [
    {
      title: "Users",
      url: "/users",
      icon: (
        <HugeiconsIcon icon={UserMultiple02Icon} strokeWidth={2} />
      ),
    },
    {
      title: "Customer Master",
      icon: (
        <HugeiconsIcon icon={Database01Icon} strokeWidth={2} />
      ),
      items: [
        {
          title: "Customers",
          url: "/customers",
          icon: (
            <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={2} />
          ),
        },
        {
          title: "Customer Filters",
          url: "/customers/filters",
          icon: (
            <HugeiconsIcon icon={FilterHorizontalIcon} strokeWidth={2} />
          ),
        },]
    },

    {
      title: "Statement Templates",
      url: "/statement-template",
      icon: (
        <HugeiconsIcon icon={LayoutTable01Icon} strokeWidth={2} />
      ),
    },
    {
      title: "Transaction Master",
      icon: (
        <HugeiconsIcon icon={TransactionIcon} strokeWidth={2} />
      ),
      items: [
        {
          title: "Transactions",
          url: "/transactions",
        },
        {
          title: "Transaction Filters",
          url: "/transactions/filters",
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
      title: "Workflows",
      icon: (
        <HugeiconsIcon icon={Flowchart01Icon} strokeWidth={2} />
      ),
      items: [
        {
          title: "Workflows",
          url: "/workflows",
        },
        {
          title: "Workflow Audiences",
          url: "/workflows/audiences",
        },
        {
          title: "Workflow Documents",
          url: "/workflows/documents",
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
