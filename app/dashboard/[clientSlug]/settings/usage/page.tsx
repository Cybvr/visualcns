"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { BuyCredits } from "@/components/company/buy-credits"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useUsage } from "@/components/company/plan-usage"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { useLocalCurrency } from "@/components/use-local-currency"

/** Settings → Usage: AI credits used this month. */
export default function CompanyUsagePage() {
  const { company } = useCompanyPage()
  const usage = useUsage(company.id)
  // Packs are priced in Naira only.
  const naira = useLocalCurrency() === "NGN"
  const planHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/plan`
  const used = usage?.credits.used ?? 0
  const limit = usage?.credits.limit ?? 0
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  // Credits are counted by calendar month, in UTC.
  const now = new Date()
  const resets = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })

  return (
    <CompanySettingsLayout>
      <SettingsGroup>
        <div className="border-b border-border p-4">
          <div className="flex justify-between gap-3">
            <span className="text-foreground">AI credits</span>
            <span className="text-muted-foreground tabular-nums">{usage ? `${percent}% used` : usage === null ? "No limit" : "…"}</span>
          </div>
          {usage && (
            <>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="AI credits" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                <div className={`h-full rounded-full ${percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-amber-600" : "bg-primary"}`} style={{ width: `${percent}%` }} />
              </div>
              <div className="mt-2 flex justify-between gap-3 text-muted-foreground tabular-nums">
                <span>{used.toLocaleString("en")} of {limit.toLocaleString("en")}</span>
                <span>Resets {resets}</span>
              </div>
            </>
          )}
        </div>
        <Link href={planHref} className="flex h-14 items-center justify-between px-4 text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          Upgrade
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      </SettingsGroup>
      {usage && (naira || usage.extra > 0) && (
        <div className="mt-6">
          <SettingsGroup title="Extra credits">
            <div className="flex h-14 items-center justify-between border-b border-border px-4 last:border-b-0">
              <span className="text-foreground">Balance</span>
              <span className="text-muted-foreground tabular-nums">{usage.extra.toLocaleString("en")}</span>
            </div>
            {naira && <BuyCredits companyId={company.id} />}
          </SettingsGroup>
        </div>
      )}
    </CompanySettingsLayout>
  )
}
