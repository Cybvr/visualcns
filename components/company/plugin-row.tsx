"use client"

import { createContext, useContext, useId, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"
import { BadgeCheck, MoreHorizontal } from "lucide-react"

import { LIBRARY_ICON, matchesSearch } from "@/components/company/library-grid"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Where each plugin's row sits, in page order. Rows with no slot of their own go last. */
export const PLUGIN_SLOTS = ["ga", "google", "gmail", "drive", "calendar", "instagram", "facebook", "metaads", "googleads", "linkedin", "twitter", "other"]

type PluginSlots = {
  /** The page's "Active" and "Available" grids, keyed `connected:<slot>` and `available:<slot>`. */
  targets: Record<string, HTMLElement>
  query: string
  /** Show only the ones that need something done. */
  onlyAttention: boolean
  /** A row says when it needs something done, and gives its icon for the notice. Null once it doesn't. */
  onAttention: (id: string, icon: ReactNode | null) => void
  /** False until the plugins have first loaded, while the grids are hidden. */
  settled: boolean
  /** A plugin says when it starts and stops loading. */
  onLoading: (id: string, loading: boolean) => void
}

export const PluginSlotsContext = createContext<PluginSlots>({ targets: {}, query: "", onlyAttention: false, onAttention: () => {}, settled: true, onLoading: () => {} })

/** Puts a row in its plugin's place, in "Active" or "Available". */
function PluginSlot({ slot, connected, children }: { slot: string; connected: boolean; children: ReactNode }) {
  const { targets } = useContext(PluginSlotsContext)
  const key = PLUGIN_SLOTS.includes(slot) ? slot : "other"
  const target = targets[`${connected ? "connected" : "available"}:${key}`]
  return target ? createPortal(children, target) : null
}

const ROW = "min-w-0 rounded-lg py-2"

/** One service on the Plugins page. `menu` holds its dropdown items, and `children` sits under the row. */
export function PluginRow({ slot, icon, name, detail, status, action, menu, busy, children }: {
  slot: string
  icon: ReactNode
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
  const { targets, query, onlyAttention, onAttention, settled } = useContext(PluginSlotsContext)
  const id = useId()
  const needsLook = Boolean(status && !status.ok)
  useEffect(() => {
    if (!needsLook) return
    onAttention(id, icon)
    return () => onAttention(id, null)
    // The icon is drawn afresh each time, but it is always the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, needsLook, onAttention])
  useEffect(() => {
    if (selected && settled) row.current?.scrollIntoView({ block: "center" })
  }, [selected, targets, settled])
  if ((onlyAttention && !needsLook) || !matchesSearch(query, name, detail)) return null
  return (
    <PluginSlot slot={slot} connected={Boolean(status)}>
      <div ref={row} role="listitem" className={cn(ROW, selected && "bg-accent")}>
        <div className="flex items-center gap-3">
          <span className={LIBRARY_ICON} aria-hidden="true">{icon}</span>
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-foreground">{name}</span>
              {status?.ok && <span title={status.label} className="shrink-0 text-muted-foreground"><BadgeCheck className="size-4" aria-hidden="true" /><span className="sr-only">{status.label}</span></span>}
            </p>
            <p className="truncate surface-caption">{status && !status.ok ? <span className="text-amber-700 dark:text-amber-500">{status.label}</span> : detail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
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
        {children && <div className="mt-3 pl-14">{children}</div>}
      </div>
    </PluginSlot>
  )
}

/** The round outline button that connects a plugin. */
export function ConnectButton({ busy, onClick, children = "Connect" }: { busy?: boolean; onClick: () => void; children?: ReactNode }) {
  return <Button type="button" variant="outline" disabled={busy} onClick={onClick} className="rounded-full">{children}</Button>
}

/** Holds a plugin's place in "Available" while it loads. */
export function PluginLoading({ slot }: { slot: string }) {
  const { onLoading } = useContext(PluginSlotsContext)
  const id = useId()
  useEffect(() => {
    onLoading(id, true)
    return () => onLoading(id, false)
  }, [id, onLoading])
  return (
    <PluginSlot slot={slot} connected={false}>
      <div role="listitem" className={ROW}><Skeleton className="h-11 w-full rounded-lg" /></div>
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
