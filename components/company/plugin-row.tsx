"use client"

import type { ReactNode } from "react"
import { MoreHorizontal } from "lucide-react"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/** One connected service on the Plugins page. `menu` holds its dropdown items, and `children` sits under the row. */
export function PluginRow({ icon, iconClassName, name, detail, status, action, menu, busy, children }: {
  icon: ReactNode
  iconClassName?: string
  name: string
  detail: string
  status?: { label: string; ok: boolean }
  action?: ReactNode
  menu?: ReactNode
  busy?: boolean
  children?: ReactNode
}) {
  return (
    <li className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", iconClassName)} aria-hidden="true">{icon}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
          {status && (
            <Badge variant="secondary" className={cn("border-transparent", status.ok ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-700")}>{status.label}</Badge>
          )}
          {action}
          {menu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" disabled={busy} className="size-8 rounded-lg text-muted-foreground hover:text-foreground" aria-label={`More options for ${name}`} title={`More options for ${name}`}>
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">{menu}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {children && <div className="mt-4 sm:pl-[52px]">{children}</div>}
    </li>
  )
}

/** Shown in place of a row whose connection couldn't be read. */
export function PluginError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <li role="alert" className="py-4 text-sm text-destructive">
      {error} <button type="button" className="ml-2 underline" onClick={onRetry}>Try again</button>
    </li>
  )
}

/** Confirms a disconnect. The children say what stops working. */
export function DisconnectDialog({ name, open, busy, onOpenChange, onConfirm, children }: { name: string; open: boolean; busy: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void; children: ReactNode }) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {name}?</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Keep connected</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); onConfirm() }}>{busy ? "Disconnecting…" : "Disconnect"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
