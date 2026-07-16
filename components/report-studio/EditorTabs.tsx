"use client"

/**
 * Report Studio — multi-file tab bar. Shows a dirty dot per unsaved tab and a
 * close button; clicking a tab makes it active in the store.
 */

import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon, Doc02Icon, File01Icon, PlayIcon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { WorkspaceTab } from "./report-studio.types"

export interface EditorTabsProps {
  tabs: WorkspaceTab[]
  activePath: string | null
  onSelect: (path: string) => void
  onClose: (path: string) => void
}

export function EditorTabs({ tabs, activePath, onSelect, onClose }: EditorTabsProps) {
  if (tabs.length === 0) {
    return (
      <div className="flex h-9 items-center border-b bg-muted/40 px-3 text-xs text-muted-foreground">
        No files open — select a file from the explorer.
      </div>
    )
  }

  return (
    <div className="flex h-9 min-h-9 items-stretch overflow-x-auto border-b bg-muted/40">
      {tabs.map((tab) => {
        const isActive = tab.path === activePath
        return (
          <div
            key={tab.path}
            className={cn(
              "group flex min-w-[120px] max-w-[220px] cursor-pointer items-center gap-1.5 border-r px-2.5 text-xs",
              isActive ? "bg-background text-foreground" : "text-muted-foreground hover:bg-accent/50"
            )}
            onClick={() => onSelect(tab.path)}
            title={tab.path}
          >
            <HugeiconsIcon
              icon={tab.kind === "preview" ? PlayIcon : tab.kind === "pdf" ? File01Icon : Doc02Icon}
              size={13}
              strokeWidth={2}
              className="shrink-0"
            />
            <span className="min-w-0 flex-1 truncate">{tab.name}</span>
            {tab.kind === "file" && tab.dirty ? (
              <span
                className="size-1.5 shrink-0 rounded-full bg-primary"
                aria-label="Unsaved changes"
                title="Unsaved changes"
              />
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              className="size-4 shrink-0 opacity-0 group-hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation()
                onClose(tab.path)
              }}
              title="Close"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={11} strokeWidth={2} />
            </Button>
          </div>
        )
      })}
    </div>
  )
}
