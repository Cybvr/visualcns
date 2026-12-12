"use client"

import Link from "next/link"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { PlanCardsRow } from "@/components/company/plan-cards-row"
import { MARKETING_TIERS } from "@/lib/cart"
import { marketingFreePlan } from "@/lib/plans"

/**
 * Marketing shows the plans only to a company that has never started. Once a
 * trial has ever begun, the page opens whatever state the plan is in, so an
 * ended trial lands on the (plan-limited) page instead of the pricing wall.
 */
export function MarketingPlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)
  const call = usePlanBilling(company.id)
  const [starting, setStarting] = useState(false)

  // Loading: hold the space, so the plans don't flash before the current one is known.
  if (billing === undefined) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted/50" aria-hidden="true" />
  // Any subscription record — trialing, paid or lapsed — opens the page.
  if (billing) return <>{children}</>

  /** Starts the free trial, which is what opens Marketing. */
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
    <section aria-labelledby="marketing-plan-title" className="mt-6 text-foreground">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="marketing-plan-title" className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          <Link href="/products/marketing" className="outline-none transition-colors hover:text-primary focus-visible:underline">
            Turn your website into customers
          </Link>
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Learns what you sell, finds who buys it, and writes your emails, posts and ads all from giving us your website link.
        </p>
      </div>

      <PlanCardsRow
        tiers={MARKETING_TIERS}
        popularId="marketing-pro"
        free={{ ...marketingFreePlan, icon: "pulse", price: "Free", ctaLabel: starting ? "Starting your trial…" : "Start free trial", onSelect: startTrial }}
      />
    </section>
  )
}
