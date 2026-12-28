"use client"

import type { ComponentType } from "react"
import Link from "next/link"
import { House, Menu, Search } from "lucide-react"

import { GaiaCapybara } from "@/components/agent/gaia-capybara"
import { UnreadMark } from "@/components/agent/unread-mark"
import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const CIRCLE = "flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-[0_6px_20px_rgba(15,23,42,0.12)] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
const ITEM = "flex size-11 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"

export type MobileNavBarItem = { key: string; label: string; icon: ComponentType<{ className?: string }>; href: string; active: boolean; badge?: number }

/** The floating bar on phones, shared by the admin and company dashboards. Must render inside SidebarProvider. */
export function MobileNavBar({ homeHref, homeActive, items, searchOpen, onSearchChange, onGaia, homeUnread = 0 }: {
  homeHref: string
  homeActive: boolean
  items: MobileNavBarItem[]
  searchOpen: boolean
  onSearchChange: (open: boolean) => void
  onGaia?: () => void
  /** New messages in the Gaia chat, which is Home. */
  homeUnread?: number
}) {
  const { setOpenMobile } = useSidebar()
  const closeSearch = () => onSearchChange(false)

  return (
    <nav
      aria-label="Dashboard"
      // Above the search screen, so the bar stays put while searching.
      className={cn("fixed inset-x-0 bottom-0 flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden", searchOpen ? "z-[60]" : "z-30")}
    >
      <Link
        href={homeHref}
        onClick={closeSearch}
        aria-label={homeUnread > 0 ? `Home, ${homeUnread} new` : "Home"}
        aria-current={!searchOpen && homeActive ? "page" : undefined}
        className={cn(CIRCLE, "relative", !searchOpen && homeActive ? "bg-muted" : "text-muted-foreground hover:text-foreground")}
      >
        <House className="size-6" aria-hidden="true" />
        <UnreadMark count={homeUnread} className="absolute right-0.5 top-0.5" />
      </Link>

      <div className="flex items-center gap-1 rounded-full border border-border bg-card/95 p-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur">
        <button
          type="button"
          onClick={() => onSearchChange(!searchOpen)}
          aria-label={searchOpen ? "Close search" : "Search"}
          aria-pressed={searchOpen}
          className={cn(ITEM, searchOpen ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          <Search className="size-6" aria-hidden="true" />
        </button>
        {items.map(({ key, label, icon: Icon, href, badge = 0, ...item }) => {
          const active = !searchOpen && item.active
          return (
            <Link
              key={key}
              href={href}
              onClick={closeSearch}
              aria-label={badge > 0 ? `${label}, ${badge} unread` : label}
              aria-current={active ? "page" : undefined}
              className={cn(ITEM, "relative", active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-6" aria-hidden="true" />
              {badge > 0 && <span className="absolute right-0 top-0.5 min-w-4 rounded-full bg-button px-1 text-center surface-caption tabular-nums text-button-foreground" aria-hidden="true">{badge > 99 ? "99+" : badge}</span>}
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => { closeSearch(); setOpenMobile(true) }}
          aria-label="Open menu"
          className={cn(ITEM, "text-muted-foreground hover:text-foreground")}
        >
          <Menu className="size-6" aria-hidden="true" />
        </button>
      </div>

      {onGaia && (
        <button
          type="button"
          onClick={() => { closeSearch(); onGaia() }}
          aria-label="New chat with Gaia"
          title="New chat with Gaia"
          className={cn(CIRCLE, "text-muted-foreground hover:text-foreground")}
        >
          <GaiaCapybara className="size-6" />
        </button>
      )}
    </nav>
  )
}
