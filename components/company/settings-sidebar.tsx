"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronLeft, Search } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { SETTINGS_PAGES } from "@/components/company/company-settings-layout"
import { sidebarColors } from "@/components/dashboard/sidebar-frame"
import { cn } from "@/lib/utils"

/** Where a company's settings live. */
export function companySettingsPath(company: { slug?: string; id: string }) {
  return `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings`
}

/**
 * The settings menu, as in Shopify: while settings are open the main menu
 * shrinks to its icon rail and this opens as a second column beside it, with
 * a way back, a search over the settings pages, the company these settings
 * belong to, the pages themselves, and the account at the foot.
 */
export function SettingsPanel({ footer }: { footer?: ReactNode }) {
  const { company, sections } = useCompanyPage()
  const pathname = usePathname()
  const [query, setQuery] = useState("")

  const base = companySettingsPath(company)
  const homeHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const pages = SETTINGS_PAGES
    .filter(([, , , key]) => sections.some((section) => section.key === key))
    .filter(([, label]) => label.toLowerCase().includes(query.trim().toLowerCase()))
  const address = company.website?.replace(/^https?:\/\//, "").replace(/\/$/, "") || company.slug || ""
  const website = company.website?.trim() ?? ""
  const websiteHref = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : ""
  const initials = company.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "C"

  return (
    <aside aria-label="Settings" className={cn("hidden w-60 shrink-0 flex-col bg-sidebar text-muted-foreground md:flex print:hidden", sidebarColors)}>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 pt-2">
        <Link href={homeHref} aria-label="Leave settings" className="flex h-9 items-center gap-2 rounded-md px-1 text-foreground outline-none transition-colors hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronLeft className="size-[18px] shrink-0" aria-hidden="true" />
          Settings
        </Link>

        <label className="relative">
          <span className="sr-only">Search settings</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search settings"
            className="h-9 w-full rounded-lg border border-sidebar-border bg-sidebar-accent/60 pl-8 pr-2 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>

        {/* Whose settings these are, with a link to their site. */}
        <div className="flex items-center gap-2 px-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-foreground">{company.name}</p>
            {address && (
              websiteHref ? (
                <a href={websiteHref} target="_blank" rel="noreferrer" className="block truncate surface-caption text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{address}</a>
              ) : (
                <p className="truncate surface-caption text-muted-foreground">{address}</p>
              )
            )}
          </div>
          {company.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logoUrl} alt="" className="size-8 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary surface-caption text-primary-foreground" aria-hidden="true">{initials}</span>
          )}
        </div>

        <nav aria-label="Settings pages" className="flex flex-col gap-0.5 pb-3">
          {pages.map(([path, label, Icon]) => {
            const href = path ? `${base}/${path}` : base
            const isActive = pathname === href || (Boolean(path) && pathname.startsWith(`${href}/`))
            return (
              <Link
                key={path}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-lg px-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  isActive ? "bg-sidebar-accent text-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {label}
              </Link>
            )
          })}
          {pages.length === 0 && <p className="px-2 py-1.5 text-muted-foreground">No settings match.</p>}
        </nav>
      </div>
      {footer && <div className="border-t border-sidebar-border px-2 py-2">{footer}</div>}
    </aside>
  )
}
