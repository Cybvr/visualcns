"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { Bell, Building2, ChevronRight, Gauge, LogOut, Palette, Plug, Receipt, ShieldCheck, User, Users } from "lucide-react"

import { useAuth } from "@/components/auth-provider"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { useNoLimits, useUsage } from "@/components/company/plan-usage"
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
  ["notifications", "Notifications", Bell, "about"],
  ["security", "Security", ShieldCheck, "about"],
  ["appearance", "Appearance", Palette, "about"],
  ["plugins", "Plugins", Plug, "plugins"],
  ["usage", "Usage", Gauge, "billings"],
  ["billing", "Billing", Receipt, "billings"],
] as const

/** How much of the AI limit closest to running out is used, as a small ring. */
function UsageRing({ percent }: { percent: number }) {
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center text-foreground">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3" className="stroke-muted" />
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3" pathLength="100" strokeDasharray={`${percent} 100`} className={percent >= 100 ? "stroke-destructive" : percent >= 80 ? "stroke-amber-600" : "stroke-primary"} />
      </svg>
      <span className="surface-caption tabular-nums">{percent}</span>
      <span className="sr-only">% used</span>
    </span>
  )
}

/** Phones: the settings home, as plain rows in rounded groups. Rows match the phone sidebar menu: 17px labels, 40px tall. */
function MobileSettingsList({ settingsPath, pages }: { settingsPath: string; pages: readonly (typeof SETTINGS_PAGES)[number][] }) {
  const { company } = useCompanyPage()
  const { user, appUser, signOut } = useAuth()
  const billing = useSubscription(company.id)
  const noLimits = useNoLimits()
  const usage = useUsage(noLimits ? "" : company.id)
  const percent = usage ? Math.max(usage.week.percent, usage.session?.percent ?? 0) : null
  const planName = billing?.plan ? PLANS[billing.plan]?.name : undefined
  const name = appUser?.displayName || user?.displayName || user?.email?.split("@")[0] || "You"
  const email = appUser?.email || user?.email || ""
  const photo = appUser?.photoURL || user?.photoURL || ""
  const showProfile = Boolean(user) && pages.some(([path]) => path === "account")
  const groups = [
    pages.filter(([path]) => path === "" || path === "team" || path === "notifications" || path === "security" || path === "appearance" || path === "plugins"),
    pages.filter(([, , , key]) => key === "billings"),
  ].filter((group) => group.length > 0)

  return (
    <div className="flex flex-col gap-3 md:hidden">
      {/* You at the top: photo, name and email, opening your profile. */}
      {showProfile && (
        <Link
          href={`${settingsPath}/account`}
          aria-label={`Your profile: ${name}`}
          className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-foreground">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
            ) : name.trim().charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-foreground">{name}</span>
            {email && <span className="block truncate surface-caption">{email}</span>}
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
      {groups.map((group) => (
        <ul key={group[0][0] || "general"} className="overflow-hidden rounded-xl border border-border bg-card">
          {group.map(([path, label, Icon]) => (
            <li key={path} className="border-b border-border last:border-b-0">
              <Link
                href={`${settingsPath}/${path || "general"}`}
                className="flex h-10 items-center gap-3 px-3 text-foreground outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <Icon className="size-[22px] shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {path === "usage" && percent !== null && <UsageRing percent={percent} />}
                {path === "billing" && planName && <span className="shrink-0 text-muted-foreground">{planName}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ))}
      {user && (
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex h-10 w-full items-center gap-3 rounded-xl border border-border bg-card px-3 text-left text-foreground outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogOut className="size-[22px] shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Sign out</span>
        </button>
      )}
    </div>
  )
}

const linkClass = (active: boolean) => cn(
  "flex h-9 shrink-0 items-center gap-2 rounded-full px-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
  active
    ? "bg-sidebar-accent text-primary"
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
