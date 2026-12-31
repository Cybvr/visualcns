"use client"

import { useState } from "react"

import type { PlanUsage } from "@/app/api/billing/usage/route"
import { BuyCredits } from "@/components/company/buy-credits"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { UpgradeModal } from "@/components/company/upgrade-modal"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { activeGrowthTier } from "@/components/company/plan-pricing"
import { useNoLimits, useUsage } from "@/components/company/plan-usage"
import { SettingsGroup, SettingsRow, SettingsValue } from "@/components/settings/settings-ui"
import { isPlanKey, planAccess, PLANS, type Subscription } from "@/lib/subscription"
import { resetsIn } from "@/lib/usage-limits"

/** The plan running now, as the card's title. */
function planTitle(billing: Subscription | null) {
  const { state } = planAccess(billing)
  if (state === "trial") return "Free trial"
  if (state === "paused") return "Free plan"
  const name = activeGrowthTier(billing)?.name ?? (isPlanKey(billing?.plan) ? PLANS[billing.plan].name : "")
  return name ? `${name} plan` : "Your plan"
}

/** One limit: how much is used and when it's full again. Undefined while loading. */
function LimitBar({ label, limit }: { label: string; limit: PlanUsage["week"] | undefined }) {
  const percent = limit?.percent ?? 0
  return (
    <div className="border-b border-border py-4">
      <div className="flex justify-between gap-3">
        <span className="text-foreground">{label}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{limit ? `${percent}% used` : "…"}</span>
      </div>
      <p className="text-muted-foreground tabular-nums">{!limit ? "…" : limit.resetsAt ? `Resets ${resetsIn(limit.resetsAt)}` : "Not used yet"}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-amber-600" : "bg-primary"}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

/** Settings → Usage: how much of the 5-hour and weekly AI limits is used. */
export default function CompanyUsagePage() {
  const { company, people } = useCompanyPage()
  const noLimits = useNoLimits()
  const usage = useUsage(noLimits ? "" : company.id)
  const billing = useSubscription(company.id)
  const title = billing === undefined ? undefined : planTitle(billing)
  const [choosing, setChoosing] = useState(false)

  if (noLimits) {
    return (
      <CompanySettingsLayout>
        <SettingsGroup>
          <SettingsRow label="Usage"><SettingsValue>Unlimited</SettingsValue></SettingsRow>
        </SettingsGroup>
      </CompanySettingsLayout>
    )
  }

  return (
    <CompanySettingsLayout>
      <SettingsGroup>
        <div className="px-4">
          <div className="pt-4 text-foreground">{title ?? "…"}</div>
          {usage?.session !== null && <LimitBar label="5-hour limit" limit={usage?.session} />}
          <LimitBar label="Weekly limit" limit={usage?.week} />
        </div>
        <button type="button" onClick={() => setChoosing(true)} className="flex h-14 w-full items-center px-4 text-primary outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          Upgrade
        </button>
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
      <UpgradeModal open={choosing} onOpenChange={setChoosing} companyId={company.id} companyName={company.name} billing={billing} seats={people.length} />
    </CompanySettingsLayout>
  )
}
