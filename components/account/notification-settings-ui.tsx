"use client"

import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"

/** Shared column labels above the notification groups. */
export function NotificationColumnHeader() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem_6rem] items-center px-4 pb-2">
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

/** One notification item, aligned under the shared column labels. */
export function NotificationRow({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem_6rem] items-center px-4 py-3.5">
      {children}
    </div>
  )
}
