"use client"

import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { PlanCardsRow } from "@/components/company/plan-cards-row"
import { SITES_TIERS } from "@/lib/cart"
import { trialPlan } from "@/lib/plans"
import { planAccess } from "@/lib/subscription"

/**
 * Websites start at the plans: a company with no plan (or one that has lapsed)
 * sees the Sites plans first, and the sites screens open once there is a trial
 * or a paid plan behind them.
 */
export function SitesPlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)
  const call = usePlanBilling(company.id)
  const [starting, setStarting] = useState(false)

  // Loading: hold the space, so the plans don't flash before the current one is known.
  if (billing === undefined) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted/50" aria-hidden="true" />
  if (billing && planAccess(billing).allowed) return <>{children}</>

  /** Starts the free trial, which is what opens Websites. */
  async function startTrial() {
    setStarting(true)
    try {
      await call("start")
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Couldn't start the trial. Please try again.")
    } finally {
      setStarting(false)
    }
  }

  return (
    <section aria-labelledby="sites-plan-title" className="mt-6 text-foreground">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="sites-plan-title" className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          Get your business online
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Pick a plan to start building, then change anything yourself, whenever you like.
        </p>
      </div>

      <PlanCardsRow
        tiers={SITES_TIERS}
        popularId="sites-pro"
        free={{ ...trialPlan, icon: "pulse", price: "Free", ctaLabel: starting ? "Starting your trial…" : "Start free trial", onSelect: startTrial }}
      />
    </section>
  )
}
