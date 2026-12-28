"use client"

import { useCallback } from "react"
import { Inbox, ListTodo } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { useCompanySearch } from "@/components/company/company-search"
import { MobileSearch } from "@/components/company/mobile-search"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { MobileNavBar } from "@/components/mobile-nav-bar"

/**
 * The dashboard on a phone: Home in its own circle, a pill with search and the
 * pages people reach for, and Gaia on the right. Search opens a full screen of its own,
 * and the menu button opens the full-screen menu.
 */
export function MobileNav() {
  const { section, sectionHref } = useCompanyPage()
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
      <MobileNavBar
        homeHref={sectionHref("about")}
        homeActive={section === "about"}
        items={items.map((item) => ({ ...item, active: section === item.key }))}
        searchOpen={search.open}
        onSearchChange={setSearchOpen}
        // Always the Gaia chat. Other chats are in the menu.
        onGaia={gaia ? () => { if (!gaia.sending) gaia.openHome(); gaia.setOpen(true) } : undefined}
        gaiaUnread={gaia?.home?.unread ? gaia.home.unreadCount || 1 : 0}
      />
    </>
  )
}
