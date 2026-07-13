import { AppSidebar } from "@/components/shared/app-sidebar"
import { requireAuth } from "@/lib/auth"

import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

export default async function Page({ children }: { children: React.ReactNode }) {
  const session = await requireAuth({ touchSession: true })
  const displayName = [session.user.firstName, session.user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim()

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar
          user={{
            name: displayName || session.user.email,
            email: session.user.email,
            avatar: "",
          }}
        />
        <SidebarInset className="min-h-svh bg-transparent">
          {children}
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
