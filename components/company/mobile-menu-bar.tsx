"use client"

import Link from "next/link"
import { Plus, Settings, X } from "lucide-react"

import { useSidebar } from "@/components/ui/sidebar"

/** The foot of the full-screen menu on phones: Settings, a new order, and close. */
export function MobileMenuBar({ settingsHref, newOrderHref }: { settingsHref: string; newOrderHref?: string }) {
  const { setOpenMobile, isMobile } = useSidebar()
  if (!isMobile) return null
  const close = () => setOpenMobile(false)
  const circle = "flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div className="flex shrink-0 items-center justify-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <Link href={settingsHref} onClick={close} aria-label="Settings" className={circle}>
        <Settings className="size-dashboard-icon" aria-hidden="true" />
      </Link>
      {newOrderHref && (
        <Link
          href={newOrderHref}
          onClick={close}
          className="flex h-14 items-center gap-2.5 rounded-full bg-[linear-gradient(120deg,#1e3fd0,#14209a)] px-6 text-white outline-none shadow-[0_8px_24px_rgba(30,63,208,0.35)] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-white text-[#1e3fd0]"><Plus className="size-4" strokeWidth={3} aria-hidden="true" /></span>
          New
        </Link>
      )}
      <button type="button" onClick={close} aria-label="Close menu" className={circle}>
        <X className="size-dashboard-icon" aria-hidden="true" />
      </button>
    </div>
  )
}
