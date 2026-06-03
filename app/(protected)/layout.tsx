import { AppSidebar } from "@/components/shared/app-sidebar"

import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

export default function Page({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>

          {children}
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
