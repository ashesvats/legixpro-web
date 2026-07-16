"use client"

/**
 * Report Studio — explorer file tree.
 *
 * Renders the report's `ReportFileNode` tree (contract.ts), with add/rename/
 * delete for both files and folders wired to the WP1 server actions
 * (`createReportNode`, `renameReportNode`, `deleteReportNode`). After any
 * mutation the tree is re-fetched via `getReportTree` so the view always
 * reflects the real filesystem.
 */

import { useState } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  Delete02Icon,
  Doc02Icon,
  FileEditIcon,
  Folder01Icon,
  FolderAddIcon,
  FolderOpenIcon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import {
  createReportNode,
  deleteReportNode,
  getReportTree,
  renameReportNode,
} from "@/app/(protected)/report-studio/actions"
import type { NodeKind, ReportFileNode } from "@/lib/report-studio/contract"
import { useReportStudioStore } from "./report-studio-store"

type PendingDialog =
  | { kind: "create"; parentPath: string; nodeKind: NodeKind }
  | { kind: "rename"; node: ReportFileNode }
  | { kind: "delete"; node: ReportFileNode }
  | null

export interface FileTreeProps {
  reportId: string
  root: ReportFileNode
  activePath: string | null
  selectedPath: string | null
  canWrite: boolean
  onOpenFile: (node: ReportFileNode) => void
  onSelectNode: (node: ReportFileNode) => void
}

export function FileTree({ reportId, root, activePath, selectedPath, canWrite, onOpenFile, onSelectNode }: FileTreeProps) {
  const setTree = useReportStudioStore((s) => s.setTree)
  const renameTabPath = useReportStudioStore((s) => s.renameTabPath)
  const removeTabsUnderPath = useReportStudioStore((s) => s.removeTabsUnderPath)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([root.path]))
  const [pending, setPending] = useState<PendingDialog>(null)
  const [nameInput, setNameInput] = useState("")
  const [busy, setBusy] = useState(false)

  const toggle = (path: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })

  async function refreshTree() {
    try {
      const res = await getReportTree(reportId)
      setTree(res.root)
    } catch (error) {
      toast.error("Could not refresh file tree", {
        description: error instanceof Error ? error.message : undefined,
      })
    }
  }

  function openCreateDialog(parentPath: string, nodeKind: NodeKind) {
    setNameInput("")
    setPending({ kind: "create", parentPath, nodeKind })
  }

  function openRenameDialog(node: ReportFileNode) {
    setNameInput(node.name)
    setPending({ kind: "rename", node })
  }

  function openDeleteDialog(node: ReportFileNode) {
    setPending({ kind: "delete", node })
  }

  async function handleCreate(parentPath: string, nodeKind: NodeKind) {
    const name = nameInput.trim()
    if (!name) return
    const path = parentPath ? `${parentPath}/${name}` : name
    setBusy(true)
    try {
      const result = await createReportNode({
        reportId,
        path,
        kind: nodeKind,
        content: nodeKind === "file" ? "" : undefined,
      })
      if (!result.ok) {
        toast.error(`Could not create ${nodeKind}`, { description: result.error })
        return
      }
      toast.success(`${nodeKind === "file" ? "File" : "Folder"} created`, { description: path })
      setExpanded((prev) => new Set(prev).add(parentPath || root.path))
      await refreshTree()
      setPending(null)
    } catch (error) {
      toast.error(`Could not create ${nodeKind}`, {
        description: error instanceof Error ? error.message : undefined,
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(node: ReportFileNode) {
    const name = nameInput.trim()
    if (!name || name === node.name) {
      setPending(null)
      return
    }
    const parentPath = node.path.includes("/") ? node.path.slice(0, node.path.lastIndexOf("/")) : ""
    const to = parentPath ? `${parentPath}/${name}` : name
    setBusy(true)
    try {
      const result = await renameReportNode({ reportId, from: node.path, to })
      if (!result.ok) {
        toast.error("Rename failed", { description: result.error })
        return
      }
      renameTabPath(node.path, to)
      toast.success("Renamed", { description: `${node.path} -> ${to}` })
      await refreshTree()
      setPending(null)
    } catch (error) {
      toast.error("Rename failed", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(node: ReportFileNode) {
    setBusy(true)
    try {
      const result = await deleteReportNode({ reportId, path: node.path })
      if (!result.ok) {
        toast.error("Delete failed", { description: result.error })
        return
      }
      removeTabsUnderPath(node.path)
      toast.success("Deleted", { description: node.path })
      await refreshTree()
      setPending(null)
    } catch (error) {
      toast.error("Delete failed", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-end border-b px-2 py-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" disabled={!canWrite}>
              <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
              Add New Entity
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openCreateDialog("", "file")}>
              <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
              New File
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openCreateDialog("", "folder")}>
              <HugeiconsIcon icon={FolderAddIcon} size={14} strokeWidth={2} />
              New Folder
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="min-h-0 flex-1 overflow-auto py-1">
        {(root.children ?? []).map((child) => (
          <TreeNode
            key={child.path}
            node={child}
            depth={0}
            expanded={expanded}
            activePath={activePath}
            selectedPath={selectedPath}
            canWrite={canWrite}
            onToggle={toggle}
            onOpenFile={onOpenFile}
            onSelectNode={onSelectNode}
            onCreate={openCreateDialog}
            onRename={openRenameDialog}
            onDelete={openDeleteDialog}
          />
        ))}
        {(root.children ?? []).length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">No files yet.</p>
        ) : null}
      </div>

      <Dialog open={pending?.kind === "create"} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              New {pending?.kind === "create" && pending.nodeKind === "folder" ? "folder" : "file"}
            </DialogTitle>
            <DialogDescription>
              Enter a name{pending?.kind === "create" && pending.nodeKind === "file" ? " with an extension (e.g. header.njk)" : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="rs-new-name">Name</Label>
            <Input
              id="rs-new-name"
              value={nameInput}
              autoFocus
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && pending?.kind === "create") {
                  handleCreate(pending.parentPath, pending.nodeKind)
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !nameInput.trim()}
              onClick={() => pending?.kind === "create" && handleCreate(pending.parentPath, pending.nodeKind)}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pending?.kind === "rename"} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="rs-rename-name">Name</Label>
            <Input
              id="rs-rename-name"
              value={nameInput}
              autoFocus
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && pending?.kind === "rename") {
                  handleRename(pending.node)
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button disabled={busy || !nameInput.trim()} onClick={() => pending?.kind === "rename" && handleRename(pending.node)}>
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pending?.kind === "delete"} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {pending?.kind === "delete" && pending.node.kind === "folder" ? "folder" : "file"}?</DialogTitle>
            <DialogDescription>
              {pending?.kind === "delete" ? pending.node.path : ""}
              {pending?.kind === "delete" && pending.node.kind === "folder"
                ? " and everything inside it will be removed."
                : " will be removed."}{" "}
              This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => pending?.kind === "delete" && handleDelete(pending.node)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface TreeNodeProps {
  node: ReportFileNode
  depth: number
  expanded: Set<string>
  activePath: string | null
  selectedPath: string | null
  canWrite: boolean
  onToggle: (path: string) => void
  onOpenFile: (node: ReportFileNode) => void
  onSelectNode: (node: ReportFileNode) => void
  onCreate: (parentPath: string, kind: NodeKind) => void
  onRename: (node: ReportFileNode) => void
  onDelete: (node: ReportFileNode) => void
}

function TreeNode({
  node,
  depth,
  expanded,
  activePath,
  selectedPath,
  canWrite,
  onToggle,
  onOpenFile,
  onSelectNode,
  onCreate,
  onRename,
  onDelete,
}: TreeNodeProps) {
  const isFolder = node.kind === "folder"
  const isOpen = expanded.has(node.path)
  const isSelected = selectedPath === node.path

  return (
    <div>
      <div
        className={cn(
          "group flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-sm hover:bg-accent",
          isSelected && "bg-accent text-accent-foreground"
        )}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => {
          onSelectNode(node)
          if (isFolder) onToggle(node.path)
          else onOpenFile(node)
        }}
      >
        <HugeiconsIcon
          icon={isFolder ? (isOpen ? FolderOpenIcon : Folder01Icon) : Doc02Icon}
          size={15}
          strokeWidth={2}
          className="shrink-0 text-muted-foreground"
        />
        <span className="min-w-0 flex-1 truncate">{node.name}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-5 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
              onClick={(e) => e.stopPropagation()}
              title="Actions"
              disabled={!canWrite}
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} size={14} strokeWidth={2} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            {isFolder ? (
              <>
                <DropdownMenuItem disabled={!canWrite} onClick={() => onCreate(node.path, "file")}>
                  <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
                  New file
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!canWrite} onClick={() => onCreate(node.path, "folder")}>
                  <HugeiconsIcon icon={FolderAddIcon} size={14} strokeWidth={2} />
                  New folder
                </DropdownMenuItem>
              </>
            ) : null}
            <DropdownMenuItem disabled={!canWrite} onClick={() => onRename(node)}>
              <HugeiconsIcon icon={FileEditIcon} size={14} strokeWidth={2} />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" disabled={!canWrite} onClick={() => onDelete(node)}>
              <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {isFolder && isOpen
        ? (node.children ?? []).map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              activePath={activePath}
              selectedPath={selectedPath}
              canWrite={canWrite}
              onToggle={onToggle}
              onOpenFile={onOpenFile}
              onSelectNode={onSelectNode}
              onCreate={onCreate}
              onRename={onRename}
              onDelete={onDelete}
            />
          ))
        : null}
    </div>
  )
}
