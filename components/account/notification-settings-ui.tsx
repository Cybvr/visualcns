"use client"

import { useEffect, useState, type ReactNode } from "react"
import { ArrowLeft, ChevronRight } from "lucide-react"

import { Label } from "@/components/ui/label"

/** Shared column labels above the notification groups (desktop only). */
export function NotificationColumnHeader() {
  return (
    <div className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem] items-center px-4 pb-2 md:grid">
      <span aria-hidden="true" />
      <span className="flex justify-center">
        <Label className="notification-settings-channel-label">In App</Label>
      </span>
      <span className="flex justify-center">
        <Label className="notification-settings-channel-label">Email</Label>
      </span>
    </div>
  )
}

/** One group's notification rows. */
export function NotificationList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:rounded-3xl">
      {children}
    </div>
  )
}

/**
 * One notification item. Desktop: a row with a switch per channel column.
 * Phones: a row showing On/Off that opens its own page with the channel switches.
 */
export function NotificationRow({ title, description, meta, on, children }: {
  title: string
  description: string
  meta?: ReactNode
  /** Whether any channel is on, shown on the phone row. */
  on: boolean
  /** One NotificationChannel per column: In app, then Email. */
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false) }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [open])

  return (
    <>
      <div className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem] items-center px-4 py-3.5 md:grid">
        <span className="min-w-0">
          <span className="notification-settings-item-label block">{title}</span>
          <span className="notification-settings-description block">{description}</span>
          {meta && <span className="block text-muted-foreground">{meta}</span>}
        </span>
        {children}
      </div>

      <button type="button" onClick={() => setOpen(true)}
        className="flex min-h-10 w-full items-center gap-3 px-3 py-2 text-left outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:hidden">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-foreground">{title}</span>
          {meta && <span className="block truncate text-sm text-muted-foreground">{meta}</span>}
        </span>
        <span className="shrink-0 text-muted-foreground">{on ? "On" : "Off"}</span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 overflow-y-auto bg-background md:hidden">
          <div className="flex h-14 items-center gap-2 px-2">
            <button type="button" onClick={() => setOpen(false)} aria-label="Back"
              className="flex size-10 items-center justify-center rounded-full outline-none active:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowLeft className="size-5" aria-hidden="true" />
            </button>
            <h2 className="min-w-0 flex-1 truncate text-center pr-12 font-medium">{title}</h2>
          </div>
          <div className="px-4 pt-3">
            {meta && <p className="mb-3 text-muted-foreground">{meta}</p>}
            <p className="mb-2 px-1 text-sm text-muted-foreground">Where you&apos;ll be notified</p>
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {children}
            </div>
            <p className="mt-2 px-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
      )}
    </>
  )
}

/** One channel's switch. Desktop: centred in its column. Phones: a labelled row; an unavailable channel is left out. */
export function NotificationChannel({ label, children }: { label: string; children?: ReactNode }) {
  if (!children) return (
    <span className="hidden justify-center text-muted-foreground md:flex">
      <span aria-hidden="true">—</span><span className="sr-only">Not available</span>
    </span>
  )
  return (
    <span className="flex min-h-10 items-center justify-between px-3 py-2 md:min-h-0 md:justify-center md:p-0">
      <span className="text-foreground md:hidden">{label}</span>
      {children}
    </span>
  )
}
