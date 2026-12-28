"use client"

import Link from "next/link"

import { BuyCredits } from "@/components/company/buy-credits"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { activeGrowthTier } from "@/components/company/plan-pricing"
import { useUsage } from "@/components/company/plan-usage"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { isPlanKey, planAccess, PLANS, type Subscription } from "@/lib/subscription"

/** The plan running now, as the card's title. */
function planTitle(billing: Subscription | null) {
  const { state } = planAccess(billing)
  if (state === "trial") return "Free trial"
  if (state === "paused") return "Free plan"
  const name = activeGrowthTier(billing)?.name ?? (isPlanKey(billing?.plan) ? PLANS[billing.plan].name : "")
  return name ? `${name} plan` : "Your plan"
}

/** Settings → Usage: how much of this month's AI credits is used. */
export default function CompanyUsagePage() {
  const { company } = useCompanyPage()
  const usage = useUsage(company.id)
  const billing = useSubscription(company.id)
  const title = billing === undefined ? undefined : planTitle(billing)
  const planHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/plan`
  const used = usage?.credits.used ?? 0
  const limit = usage?.credits.limit ?? 0
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const resets = usage ? new Date(usage.resetsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }) : ""

  return (
    <CompanySettingsLayout>
      <SettingsGroup>
        <div className="px-4">
          <div className="border-b border-border py-4">
            <div className="flex justify-between gap-3">
              <span className="text-foreground">{title ?? "…"}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">{usage ? `${used.toLocaleString("en")} of ${limit.toLocaleString("en")} credits used` : "…"}</span>
            </div>
            <p className="text-muted-foreground tabular-nums">{usage ? `Resets on ${resets} · ${usage.leads.used.toLocaleString("en")} of ${usage.leads.limit.toLocaleString("en")} leads used` : "…"}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Plan usage" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full ${percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-amber-600" : "bg-primary"}`} style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
        <Link href={planHref} className="flex h-14 items-center px-4 text-primary outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          Upgrade
        </Link>
      </SettingsGroup>
      {usage && (
        <div className="mt-6">
          <SettingsGroup title="Extra credits">
            <div className="flex h-14 items-center justify-between border-b border-border px-4 last:border-b-0">
              <span className="text-foreground">Balance</span>
              <span className="text-muted-foreground tabular-nums">{usage.extra.toLocaleString("en")}</span>
            </div>
            <BuyCredits companyId={company.id} planTitle={title} />
          </SettingsGroup>
        </div>
      )}
    </CompanySettingsLayout>
  )
}
