"use client"

import { useCallback } from "react"
import Link from "next/link"
import { House, Inbox, Megaphone, Menu, Search } from "lucide-react"

import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanySearch } from "@/components/company/company-search"
import { MobileSearch } from "@/components/company/mobile-search"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const CIRCLE = "flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-[0_6px_20px_rgba(15,23,42,0.12)] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
const ITEM = "flex size-11 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"

/**
 * The dashboard on a phone: Home in its own circle, a pill with search and the
 * pages people reach for, and Ngai on the right. Search opens a full screen of its own,
 * and the menu button opens the full-screen menu.
 */
export function MobileNav() {
  const { section, sectionHref } = useCompanyPage()
  const { setOpenMobile } = useSidebar()
  const { hideMobileFooter } = usePageHeaderOverride()
  const search = useCompanySearch({ hotkey: false })
  const ngai = useCompanyNgai()
  const setSearchOpen = search.setOpen
  const closeSearch = useCallback(() => setSearchOpen(false), [setSearchOpen])

  if (hideMobileFooter) return null

  const items = [
    { key: "email", label: "Inbox", icon: Inbox, href: sectionHref("email") },
    { key: "projects", label: "Autopilot", icon: Megaphone, href: sectionHref("projects") },
  ]

  return (
    <>
      <MobileSearch open={search.open} onClose={closeSearch} results={search.results} />
      <nav
        aria-label="Dashboard"
        // Above the search screen, so the bar stays put while searching.
        className={cn("fixed inset-x-0 bottom-0 flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden", search.open ? "z-[60]" : "z-30")}
      >
        <Link
          href={sectionHref("about")}
          onClick={closeSearch}
          aria-label="Home"
          aria-current={!search.open && section === "about" ? "page" : undefined}
          className={cn(CIRCLE, !search.open && section === "about" ? "bg-muted" : "text-muted-foreground hover:text-foreground")}
        >
          <House className="size-6" aria-hidden="true" />
        </Link>

        <div className="flex items-center gap-1 rounded-full border border-border bg-card/95 p-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur">
          <button
            type="button"
            onClick={() => search.setOpen(!search.open)}
            aria-label={search.open ? "Close search" : "Search"}
            aria-pressed={search.open}
            className={cn(ITEM, search.open ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            <Search className="size-6" aria-hidden="true" />
          </button>
          {items.map(({ key, label, icon: Icon, href }) => {
            const active = !search.open && section === key
            return (
              <Link
                key={key}
                href={href}
                onClick={closeSearch}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cn(ITEM, active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <Icon className="size-6" aria-hidden="true" />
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

        {ngai && (
          <button
            type="button"
            // A fresh session every time, as the admin's Ngai entry does, rather than resuming the last chat.
            onClick={() => { closeSearch(); ngai.reset(); ngai.setOpen(true) }}
            aria-label="New chat with Ngai"
            title="New chat with Ngai"
            className={CIRCLE}
          >
            <NgaiMark className="size-7" />
          </button>
        )}
      </nav>
    </>
  )
}
