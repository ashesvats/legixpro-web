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
  SidebarSeparator,
  SidebarRail,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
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
  TransactionIcon,
  Share08Icon,
  MoreHorizontalCircle01Icon,
  CodeFolderIcon,
} from "@hugeicons/core-free-icons"
import Link from "next/link"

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
    // {
    //   title: "Statement Templates",
    //   url: "/statement-template",
    //   icon: (
    //     <HugeiconsIcon icon={LayoutTable01Icon} strokeWidth={2} />
    //   ),
    // },
    // {
    //   title: "Workflows",
    //   url: "/workflows",
    //   icon: (
    //     <HugeiconsIcon icon={Share08Icon} strokeWidth={2} />
    //   ),
    //   items: [
    //     {
    //       title: "Builder",
    //       url: "/workflows",
    //     },
    //     {
    //       title: "Reports",
    //       url: "/workflows/reports",
    //     },
    //   ],
    // },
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
  templates: [
    {
      name: "Monthly Statement",
      url: "/statement-template",
      icon: <HugeiconsIcon icon={LayoutTable01Icon} strokeWidth={2} />,
    },
    {
      name: "Current Account Report",
      url: "/statement-template",
      icon: <HugeiconsIcon icon={LayoutTable01Icon} strokeWidth={2} />,
    },
    {
      name: "Savings Account Report",
      url: "/statement-template",
      icon: <HugeiconsIcon icon={LayoutTable01Icon} strokeWidth={2} />,
    },
  ],
  workflows: [
    {
      name: "Monthly Statement Delivery",
      url: "/workflows",
      icon: <HugeiconsIcon icon={Share08Icon} strokeWidth={2} />,
    },
    {
      name: "Email Statement Campaign",
      url: "/workflows",
      icon: <HugeiconsIcon icon={Share08Icon} strokeWidth={2} />,
    },
    {
      name: "SMS Statement Reminders",
      url: "/workflows",
      icon: <HugeiconsIcon icon={Share08Icon} strokeWidth={2} />,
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
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Templates</SidebarGroupLabel>
          <SidebarMenu>
            {data.templates.map((item) => (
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
                <Link href={"/statement-template"}>
                  <HugeiconsIcon icon={MoreHorizontalCircle01Icon} strokeWidth={2} />
                  <span>More</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Workflows</SidebarGroupLabel>
          <SidebarMenu>
            {data.workflows.map((item) => (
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
                <Link href="/workflows">
                  <HugeiconsIcon icon={MoreHorizontalCircle01Icon} strokeWidth={2} />
                  <span>More</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-3 pb-3 pt-2">
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
