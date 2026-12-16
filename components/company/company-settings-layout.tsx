"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { ChevronRight, CreditCard, Gem, Receipt, Search, Settings2, TrendingUp, User, Users } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { cn } from "@/lib/utils"

const SETTINGS_ITEMS = [
  ["company-settings-profile", "Profile", User],
  ["company-settings-team", "Team", Users],
] as const

/** Company settings pages, each at /{slug}/settings/{path}. The last field is the section that must be open for the page to show. */
export const SETTINGS_PAGES = [
  ["", "General", Settings2, "about"],
  ["account", "Account", User, "about"],
  ["team", "Team", Users, "about"],
  ["analytics", "Analytics", TrendingUp, "analytics"],
  ["plan", "Plan", Gem, "billings"],
  ["billing", "Billing", Receipt, "billings"],
  ["payments", "Payments", CreditCard, "billings"],
] as const

/** Headings for the phone settings list, by the section each page needs. */
const GROUP_LABELS: Record<string, string> = { about: "Company", analytics: "Insights", billings: "Billing" }

/** Phones: the settings home is a plain list of pages, as in Shopify. */
function MobileSettingsList({ settingsPath, pages }: { settingsPath: string; pages: readonly (typeof SETTINGS_PAGES)[number][] }) {
  const [query, setQuery] = useState("")
  const term = query.trim().toLowerCase()
  const shown = pages.filter(([, label]) => label.toLowerCase().includes(term))
  const groups = Object.keys(GROUP_LABELS)
    .map((key) => ({ key, label: GROUP_LABELS[key], items: shown.filter((page) => page[3] === key) }))
    .filter((group) => group.items.length > 0)

  return (
    <div className="flex flex-col gap-6 md:hidden">
      <label className="relative block">
        <span className="sr-only">Search settings</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search settings"
          className="h-12 w-full rounded-full border border-border bg-background pl-12 pr-4 text-base text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`settings-group-${group.key}`}>
          <h2 id={`settings-group-${group.key}`} className="px-1 pb-1 text-lg font-semibold text-foreground">{group.label}</h2>
          <ul>
            {group.items.map(([path, label, Icon]) => (
              <li key={path}>
                <Link
                  href={`${settingsPath}/${path || "general"}`}
                  className="flex h-14 items-center gap-4 rounded-lg px-1 text-base text-foreground outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 && <p className="px-1 text-sm text-muted-foreground">No settings match.</p>}
    </div>
  )
}

const linkClass = (active: boolean) => cn(
  "flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-sm leading-6 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
  active
    ? "bg-sidebar-accent font-semibold text-primary"
    : "text-foreground hover:bg-muted hover:text-sidebar-accent-foreground",
)

/**
 * Dashboard settings use section anchors; company-site settings use pages.
 * `wide` gives data pages the full width instead of the form column.
 */
export function CompanySettingsLayout({ children, includeProfile = true, includeTeam = false, wide = false }: { children: ReactNode; includeProfile?: boolean; includeTeam?: boolean; wide?: boolean }) {
  const { company, mode, sections } = useCompanyPage()
  const pathname = usePathname()
  const settingsPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings`
  const onSettingsPage = mode !== "routes" || pathname === settingsPath
  const items = (mode === "routes" ? [] : SETTINGS_ITEMS).filter(([id]) =>
    (includeProfile || id !== "company-settings-profile") && (includeTeam || id !== "company-settings-team"))
  const pages = mode === "routes" ? SETTINGS_PAGES.filter(([, , , key]) => sections.some((section) => section.key === key)) : []
  const ids = onSettingsPage ? items.map(([id]) => id).join(",") : ""
  const [active, setActive] = useState<string>(items[0]?.[0] ?? "")

  // The link for whichever section is in the top part of the screen stays highlighted, like the sidebar.
  useEffect(() => {
    if (!ids) return
    const visible = new Set<string>()
    const order = ids.split(",")
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id)
        else visible.delete(entry.target.id)
      }
      const first = order.find((id) => visible.has(id))
      if (first) setActive(first)
    }, { rootMargin: "0px 0px -60% 0px" })
    for (const id of order) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [ids])

  return (
    <div className={cn(
      "mx-auto grid w-full gap-8 lg:items-start",
      // Company-page settings start at the same height as every other company page.
      mode === "routes" && "mt-4",
      // There the sidebar is the settings menu on desktop, so the page needs no menu column.
      mode === "routes"
        ? (wide ? "max-w-6xl" : "max-w-xl")
        : wide
          ? "max-w-6xl lg:grid-cols-[9rem_minmax(0,1fr)]"
          : "max-w-5xl lg:w-fit lg:max-w-full lg:grid-cols-[9rem_minmax(0,36rem)] lg:justify-center",
    )}>
      {/* Phones: the settings home lists every page; each page has the header's back arrow to return here. */}
      {mode === "routes" && pathname === settingsPath && <MobileSettingsList settingsPath={settingsPath} pages={pages} />}
      <aside className={cn("lg:sticky lg:top-6 lg:pt-5", mode === "routes" && "hidden")}>
        <nav aria-label="Settings pages" className="flex gap-0.5 overflow-x-auto lg:flex-col">
          {items.map(([id, label, Icon]) => {
            const isActive = onSettingsPage && active === id
            return onSettingsPage ? (
              <a key={id} href={`#${id}`} aria-current={isActive ? "location" : undefined} onClick={() => setActive(id)} className={linkClass(isActive)}>
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {label}
              </a>
            ) : (
              <Link key={id} href={`${settingsPath}#${id}`} className={linkClass(false)}>
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {label}
              </Link>
            )
          })}
          {pages.map(([path, label, Icon]) => {
            const href = path ? `${settingsPath}/${path}` : settingsPath
            const isActive = pathname === href
            return (
              <Link key={path} href={href} aria-current={isActive ? "page" : undefined} className={linkClass(isActive)}>
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {label}
              </Link>
            )
          })}
        </nav>
      </aside>
      {mode === "routes" && pathname === settingsPath ? <div className="max-md:hidden">{children}</div> : children}
    </div>
  )
}
