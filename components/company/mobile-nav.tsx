"use client"

import { useCallback } from "react"
import Link from "next/link"
import { House, Inbox, ListTodo, Menu, Search } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { useCompanySearch } from "@/components/company/company-search"
import { MobileSearch } from "@/components/company/mobile-search"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const ITEM = "flex size-12 shrink-0 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
const ACTIVE = "bg-[#e8edf7] text-[#1a56db] dark:bg-white/10 dark:text-foreground"
const IDLE = "text-muted-foreground hover:text-foreground"

/**
 * The dashboard on a phone: one bar along the foot of the screen with Home, search,
 * the pages people reach for, the menu and Gaia. Search opens a full screen of its own,
 * and the menu button opens the full-screen menu.
 */
export function MobileNav() {
  const { section, sectionHref } = useCompanyPage()
  const { setOpenMobile } = useSidebar()
  const { hideMobileFooter } = usePageHeaderOverride()
  const search = useCompanySearch({ hotkey: false })
  const gaia = useCompanyGaia()
  const setSearchOpen = search.setOpen
  const closeSearch = useCallback(() => setSearchOpen(false), [setSearchOpen])

  if (hideMobileFooter) return null

  const items = [
    { key: "email", label: "Inbox", icon: Inbox, href: sectionHref("email") },
    { key: "projects", label: "Tasks", icon: ListTodo, href: sectionHref("projects") },
  ]

  return (
    <>
      <MobileSearch open={search.open} onClose={closeSearch} results={search.results} />
      <nav
        aria-label="Dashboard"
        // Above the search screen, so the bar stays put while searching.
        className={cn("fixed inset-x-0 bottom-0 flex items-center justify-between border-t border-border bg-card px-[18px] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden", search.open ? "z-[60]" : "z-30")}
      >
        <Link
          href={sectionHref("about")}
          onClick={closeSearch}
          aria-label="Home"
          aria-current={!search.open && section === "about" ? "page" : undefined}
          className={cn(ITEM, !search.open && section === "about" ? ACTIVE : IDLE)}
        >
          <House className="size-6" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={() => search.setOpen(!search.open)}
          aria-label={search.open ? "Close search" : "Search"}
          aria-pressed={search.open}
          className={cn(ITEM, search.open ? ACTIVE : IDLE)}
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
              className={cn(ITEM, active ? ACTIVE : IDLE)}
            >
              <Icon className="size-6" aria-hidden="true" />
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => { closeSearch(); setOpenMobile(true) }}
          aria-label="Open menu"
          className={cn(ITEM, IDLE)}
        >
          <Menu className="size-6" aria-hidden="true" />
        </button>

        {gaia && (
          <button
            type="button"
            // A fresh session every time, as the admin's Gaia entry does, rather than resuming the last chat.
            onClick={() => { closeSearch(); gaia.reset(); gaia.setOpen(true) }}
            aria-label="New chat with Gaia"
            title="New chat with Gaia"
            className={cn(ITEM, "text-foreground")}
          >
            <GaiaMark className="size-6" />
          </button>
        )}
      </nav>
    </>
  )
}
