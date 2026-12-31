"use client"

import { useEffect, useState } from "react"

import type { PlanUsage as Usage } from "@/app/api/billing/usage/route"
import { useAuth } from "@/components/auth-provider"

/** The superadmin has no limits. Viewing as someone else shows theirs. */
export function useNoLimits() {
  const { role, isViewingAs } = useAuth()
  return role === "superadmin" && !isViewingAs
}

/** What the company has used of its plan: undefined while loading or if it failed. */
export function useUsage(companyId: string) {
  const { user } = useAuth()
  const [usage, setUsage] = useState<Usage | undefined>(undefined)
  const [paid, setPaid] = useState(0)

  // A payment just confirmed on this page changes the numbers.
  useEffect(() => {
    const reload = () => setPaid((count) => count + 1)
    window.addEventListener("payment-received", reload)
    return () => window.removeEventListener("payment-received", reload)
  }, [])

  useEffect(() => {
    setUsage(undefined)
    if (!user || !companyId) return
    let live = true
    user.getIdToken()
      .then((token) => fetch(`/api/billing/usage?companyId=${encodeURIComponent(companyId)}`, { headers: { Authorization: `Bearer ${token}` } }))
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((body: { usage: Usage }) => { if (live) setUsage(body.usage) })
      .catch(() => undefined)
    return () => { live = false }
  }, [user, companyId, paid])

  return usage
}

/** The AI limits, this month's leads, and open campaigns on plans that limit them. */
export function PlanUsage({ companyId }: { companyId: string }) {
  const usage = useUsage(companyId)

  if (!usage) return null
  const rows = [
    ...(usage.session ? [{ label: "5-hour AI limit", used: usage.session.percent, limit: 100, share: true }] : []),
    { label: "Weekly AI limit", used: usage.week.percent, limit: 100, share: true },
    { label: "Leads this month", ...usage.leads, share: false },
    ...(usage.projects ? [{ label: "Open campaigns", ...usage.projects, share: false }] : []),
  ]
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {rows.map(({ label, used, limit, share }) => (
        <div key={label}>
          <div className="flex justify-between gap-3">
            <span className="surface-body">{label}</span>
            <span className="surface-body tabular-nums">{share ? `${used}% used` : `${used.toLocaleString("en")} of ${limit.toLocaleString("en")}`}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuenow={Math.min(used, limit)} aria-valuemin={0} aria-valuemax={limit}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
