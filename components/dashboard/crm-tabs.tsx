"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"
import { usePathname } from "next/navigation"
import { collection, getCountFromServer } from "firebase/firestore"

import { useAuth } from "@/components/auth-provider"

import { db } from "@/lib/firebase"
import { cn } from "@/lib/utils"

/** Contact lists retain their own addresses so existing links keep working. */
export const CRM_TABS = [
  { label: "Contacts", href: "/admin/users", collection: "users" },
  { label: "Leads", href: "/admin/leads", collection: "leads" },
  { label: "Lists", href: "/admin/email/lists", collection: null },
] as const

/** Last known counts, kept between tab switches. */
let cachedCounts: Record<string, number> = {}

export const CRM_PATHS = CRM_TABS.map((tab) => tab.href)

/** The CRM tab bar. Shows only on the three list pages, not on a company's own page. */
export function CrmTabs({ action }: { action?: ReactNode } = {}) {
  const pathname = usePathname()
  const { isAdmin, isImpersonating } = useAuth()
  // Start from the last counts so switching tabs (which remounts this bar) doesn't blink.
  const [counts, setCounts] = useState<Record<string, number>>(() => cachedCounts)

  // How many records each list holds, shown beside its tab name.
  useEffect(() => {
    if (!isAdmin || isImpersonating) return
    let cancelled = false
    Promise.all(
      CRM_TABS.flatMap((tab) => {
        if (!tab.collection) return []
        return getCountFromServer(collection(db, tab.collection)).then((snapshot) => [tab.href, snapshot.data().count] as const)
      }),
    )
      .then((entries) => {
        cachedCounts = Object.fromEntries(entries)
        if (!cancelled) setCounts(cachedCounts)
      })
      .catch((error) => console.warn("Could not load list counts:", error))
    return () => { cancelled = true }
  }, [isAdmin, isImpersonating, pathname])
  // Creators and clients see Campaigns on its own, without the CRM tabs.
  if (!isAdmin || isImpersonating) return null
  const current = CRM_TABS.find((tab) => tab.href === pathname)
  if (!current) return null
  return (
    <div className="mb-4 w-full">
      <AdminBreadcrumb parent={current.label === "Contacts" ? undefined : "Contacts"} title={current.label} action={action} />
      <nav aria-label="Contacts, Leads and Lists" className="mt-5 inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-0.5">
        {CRM_TABS.map((tab) => {
          const active = pathname === tab.href
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-md px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {tab.label}
              {counts[tab.href] !== undefined && <span className="ml-1.5 tabular-nums text-muted-foreground">{counts[tab.href].toLocaleString()}</span>}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
