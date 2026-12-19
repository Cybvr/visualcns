"use client"

import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"

/** Shared column labels above the notification groups (desktop only; mobile labels each switch). */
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

/** One group's notification rows, aligned under the shared column labels. */
export function NotificationList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
      {children}
    </div>
  )
}

/** One notification item: columns on desktop, stacked with labelled switches on mobile. */
export function NotificationRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3.5 md:grid md:grid-cols-[minmax(0,1fr)_6rem_6rem] md:items-center md:gap-0">
      {children}
    </div>
  )
}

/** One channel cell. On mobile it shows its own label beside the switch; an unavailable channel is hidden there. */
export function NotificationChannel({ label, children }: { label: string; children?: ReactNode }) {
  if (!children) return (
    <span className="hidden justify-center text-muted-foreground md:flex">
      <span aria-hidden="true">—</span><span className="sr-only">Not available</span>
    </span>
  )
  return (
    <span className="flex items-center justify-between md:justify-center">
      <span className="text-muted-foreground md:hidden">{label}</span>
      {children}
    </span>
  )
}
