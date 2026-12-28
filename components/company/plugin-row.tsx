"use client"

import { createContext, useContext, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"
import { MoreHorizontal } from "lucide-react"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Where each plugin's row sits, in page order. Rows with no slot of their own go last. */
export const PLUGIN_SLOTS = ["ga", "google", "gmail", "drive", "calendar", "instagram", "facebook", "metaads", "linkedin", "twitter", "openai", "claude", "gemini", "deepseek", "muse", "exa", "firecrawl", "parallel", "other"]

/** The Plugins page's "Connected" and "Available plugins" cards, keyed `connected:<slot>` and `available:<slot>`. */
export const PluginSlotsContext = createContext<Record<string, HTMLElement>>({})

/** Puts a row in its plugin's place, in "Connected" or "Available plugins". */
function PluginSlot({ slot, connected, children }: { slot: string; connected: boolean; children: ReactNode }) {
  const targets = useContext(PluginSlotsContext)
  const key = PLUGIN_SLOTS.includes(slot) ? slot : "other"
  const target = targets[`${connected ? "connected" : "available"}:${key}`]
  return target ? createPortal(children, target) : null
}

const ROW = "relative px-4 py-4 sm:px-5 before:absolute before:-top-px before:inset-x-0 before:h-px before:bg-border"

/** One service on the Plugins page. `menu` holds its dropdown items, and `children` sits under the row. */
export function PluginRow({ slot, icon, iconClassName, name, detail, status, action, menu, busy, children }: {
  slot: string
  icon: ReactNode
  iconClassName?: string
  name: string
  detail: string
  /** Set once connected: "On", or what still needs doing. */
  status?: { label: string; ok: boolean }
  action?: ReactNode
  menu?: ReactNode
  busy?: boolean
  children?: ReactNode
}) {
  const plugin = useSearchParams().get("plugin")
  const selected = (plugin === "ga4" ? "ga" : plugin === "googlebusiness" ? "google" : plugin === "social" ? "instagram" : plugin) === slot
  const row = useRef<HTMLDivElement>(null)
  const targets = useContext(PluginSlotsContext)
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: "center" })
  }, [selected, targets])
  return (
    <PluginSlot slot={slot} connected={Boolean(status)}>
      <div ref={row} role="listitem" className={cn(ROW, selected && "bg-accent")}>
        <div className="flex items-center gap-4">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl sm:size-12", iconClassName)} aria-hidden="true">{icon}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-foreground">{name}</p>
            <p className="mt-0.5 truncate surface-caption">{detail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {status && (
              <span className={cn("flex items-center gap-1.5 pr-1", status.ok ? "text-emerald-700" : "text-amber-700")}>
                <span className={cn("size-2 rounded-full", status.ok ? "bg-emerald-500" : "bg-amber-500")} aria-hidden="true" />
                {status.label}
              </span>
            )}
            {action}
            {menu && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" disabled={busy} className="size-9 rounded-full text-muted-foreground hover:text-foreground" aria-label={`More options for ${name}`} title={`More options for ${name}`}>
                    <MoreHorizontal className="size-5" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">{menu}</DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
        {children && <div className="mt-4 sm:pl-16">{children}</div>}
      </div>
    </PluginSlot>
  )
}

/** The round outline button that connects a plugin. */
export function ConnectButton({ busy, onClick, children = "Connect" }: { busy?: boolean; onClick: () => void; children?: ReactNode }) {
  return <Button type="button" variant="outline" disabled={busy} onClick={onClick} className="h-10 rounded-full px-5">{children}</Button>
}

/** Holds a plugin's place in "Available plugins" while it loads. */
export function PluginLoading({ slot }: { slot: string }) {
  return (
    <PluginSlot slot={slot} connected={false}>
      <div role="listitem" className={ROW}><Skeleton className="h-12 w-full rounded-2xl" /></div>
    </PluginSlot>
  )
}

/** Shown in place of a row whose connection couldn't be read. */
export function PluginError({ slot, error, onRetry }: { slot: string; error: string; onRetry: () => void }) {
  return (
    <PluginSlot slot={slot} connected={false}>
      <div role="listitem" className={cn(ROW, "text-destructive")}>
        <span role="alert">{error}</span> <button type="button" className="ml-2 underline" onClick={onRetry}>Try again</button>
      </div>
    </PluginSlot>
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
