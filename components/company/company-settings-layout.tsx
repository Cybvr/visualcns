"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { Building2, ChevronRight, CreditCard, Gem, Receipt, TrendingUp, User, Users } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { PLANS } from "@/lib/subscription"
import { cn } from "@/lib/utils"

const SETTINGS_ITEMS = [
  ["company-settings-profile", "Profile", User],
  ["company-settings-team", "Team", Users],
] as const

/** Company settings pages, each at /{slug}/settings/{path}. The last field is the section that must be open for the page to show. */
export const SETTINGS_PAGES = [
  ["", "Organisation", Building2, "about"],
  ["account", "Your profile", User, "about"],
  ["team", "Team", Users, "about"],
  ["analytics", "Analytics", TrendingUp, "analytics"],
  ["plan", "Plan", Gem, "billings"],
  ["billing", "Billing", Receipt, "billings"],
  ["payments", "Payments", CreditCard, "billings"],
] as const

/** Phones: the settings home. Your profile and the company at the top, then the other pages in rounded groups. */
function MobileSettingsList({ settingsPath, pages }: { settingsPath: string; pages: readonly (typeof SETTINGS_PAGES)[number][] }) {
  const { company } = useCompanyPage()
  const { user, appUser } = useAuth()
  const billing = useSubscription(company.id)
  const has = (path: string) => pages.some(([page]) => page === path)
  const href = (path: string) => `${settingsPath}/${path || "general"}`
  const name = appUser?.displayName || user?.displayName || user?.email?.split("@")[0] || "You"
  const email = appUser?.email || user?.email || ""
  const photo = appUser?.photoURL || user?.photoURL || ""
  const planName = billing?.plan ? PLANS[billing.plan]?.name : undefined

  const rest = pages.filter(([path]) => path !== "" && path !== "account")
  const groups = [
    rest.filter(([path]) => path === "team"),
    rest.filter(([path]) => path === "analytics"),
    rest.filter(([, , , key]) => key === "billings"),
  ].filter((group) => group.length > 0)

  return (
    <div className="flex flex-col gap-4 md:hidden">
      {(has("account") || has("")) && (
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          {has("account") && (
            <ProfileRow href={href("account")} title={name} subtitle={[email, planName].filter(Boolean).join(" · ")} image={photo} fallback={name} label="Your profile" />
          )}
          {has("") && (
            <ProfileRow href={href("")} title={company.name || "Your company"} subtitle={company.categoryLabel || "Company details"} image={company.logoUrl} fallback={company.name || "C"} label="Organisation" square />
          )}
        </div>
      )}

      {groups.map((group) => (
        <ul key={group[0][0]} className="overflow-hidden rounded-3xl border border-border bg-card">
          {group.map(([path, label, Icon]) => (
            <li key={path} className="border-b border-border last:border-b-0">
              <Link
                href={href(path)}
                className="flex h-16 items-center gap-4 px-5 text-base text-foreground outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {path === "plan" && planName && <span className="shrink-0 text-muted-foreground">{planName}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

/** A top row on the phone settings home: a picture or initial, a name and one line under it. */
function ProfileRow({ href, title, subtitle, image, fallback, label, square = false }: { href: string; title: string; subtitle?: string; image?: string; fallback: string; label: string; square?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${title}`}
      className="flex items-center gap-4 border-b border-border px-4 py-4 outline-none transition-colors last:border-b-0 active:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className={cn("flex size-14 shrink-0 items-center justify-center overflow-hidden bg-muted text-lg font-medium text-foreground", square ? "rounded-2xl" : "rounded-full")}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" referrerPolicy="no-referrer" className={square ? "size-full object-contain p-1.5" : "size-full object-cover"} />
        ) : fallback.trim().charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block truncate text-lg text-foreground">{title}</span>
        {subtitle && <span className="block truncate text-sm text-muted-foreground">{subtitle}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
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
