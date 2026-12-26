"use client"

import { useEffect, useState } from "react"

import type { PlanUsage as Usage } from "@/app/api/billing/usage/route"
import { useAuth } from "@/components/auth-provider"

/** AI credits and projects used on the company's plan. Shows nothing on an older plan, which has no counts. */
export function PlanUsage({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  const [usage, setUsage] = useState<Usage | null>(null)

  useEffect(() => {
    if (!user || !companyId) return
    let live = true
    user.getIdToken()
      .then((token) => fetch(`/api/billing/usage?companyId=${encodeURIComponent(companyId)}`, { headers: { Authorization: `Bearer ${token}` } }))
      .then((response) => (response.ok ? response.json() : { usage: null }))
      .then((body: { usage: Usage | null }) => { if (live) setUsage(body.usage) })
      .catch(() => undefined)
    return () => { live = false }
  }, [user, companyId])

  if (!usage) return null
  const rows = [
    { label: "AI credits this month", ...usage.credits },
    { label: "Open campaigns", ...usage.projects },
  ]
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {rows.map(({ label, used, limit }) => (
        <div key={label}>
          <div className="flex justify-between gap-3">
            <span className="surface-body">{label}</span>
            <span className="surface-body tabular-nums">{used.toLocaleString("en")} of {limit.toLocaleString("en")}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuenow={Math.min(used, limit)} aria-valuemin={0} aria-valuemax={limit}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
