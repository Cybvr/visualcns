"use client"

import { useAuth } from "@/components/auth-provider"
import { cn } from "@/lib/utils"

/** How many new messages there are: a number, or a dot for someone who turned numbers off. */
export function UnreadMark({ count, className }: { count: number; className?: string }) {
  const { appUser } = useAuth()
  if (count < 1) return null
  const numbers = appUser?.gaiaNotifications?.countsAsNumbers !== false
  return (
    <span className={cn("pointer-events-none inline-flex shrink-0 items-center justify-center rounded-full bg-primary text-xs tabular-nums text-primary-foreground", numbers ? "h-5 min-w-5 px-1" : "size-2", className)}>
      {numbers && <span aria-hidden="true">{count > 99 ? "99+" : count}</span>}
      <span className="sr-only">{count} new</span>
    </span>
  )
}
