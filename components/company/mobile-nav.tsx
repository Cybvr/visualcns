"use client"

import Link from "next/link"
import { House, Mail, Menu, ReceiptText, Search } from "lucide-react"

import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanySearch } from "@/components/company/company-search"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { NavUser } from "@/components/nav-user"
import { GlobalSearchDialog } from "@/components/search/global-search"
import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const CIRCLE = "flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-[0_6px_20px_rgba(15,23,42,0.12)]"
const ITEM = "flex size-10 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"

/**
 * The dashboard on a phone: a floating bar with the pages people reach for, a
 * search circle, and the account. The menu button opens the full sidebar.
 */
export function MobileNav() {
  const { company, section, sectionHref } = useCompanyPage()
  const { setOpenMobile } = useSidebar()
  const { hideMobileFooter } = usePageHeaderOverride()
  const search = useCompanySearch({ hotkey: false })
  const ngai = useCompanyNgai()

  if (hideMobileFooter) return null

  const items = [
    { key: "about", label: "Home", icon: House, href: sectionHref("about") },
    { key: "email", label: "Email", icon: Mail, href: sectionHref("email") },
    { key: "billings", label: "Billing", icon: ReceiptText, href: sectionHref("billings") },
  ]

  return (
    <nav
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <button type="button" onClick={search.openSearch} aria-label="Search" className={CIRCLE}>
        <Search className="size-5" aria-hidden="true" />
      </button>

      <div className="flex items-center gap-1 rounded-full border border-border bg-card/95 p-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur">
        {items.map(({ key, label, icon: Icon, href }) => {
          const active = section === key
          return (
            <Link
              key={key}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(ITEM, active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-5" aria-hidden="true" />
            </Link>
          )
        })}
        {ngai && (
          <button type="button" onClick={() => ngai.setOpen(true)} aria-label="Open Ngai" className={cn(ITEM, "text-muted-foreground hover:text-foreground")}>
            <NgaiMark className="size-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          aria-label="Open menu"
          className={cn(ITEM, "text-muted-foreground hover:text-foreground")}
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className={CIRCLE}>
        <NavUser
          variant="header"
          accountLabel="My Account"
          accountHref={`/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/account`}
          backToDashboard
        />
      </div>

      <GlobalSearchDialog open={search.open} onOpenChange={search.setOpen} results={search.results} placeholder={`Search ${company.name}…`} />
    </nav>
  )
}
