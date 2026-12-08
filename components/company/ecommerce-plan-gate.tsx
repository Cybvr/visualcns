"use client"

import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { PlanCardsRow } from "@/components/company/plan-cards-row"
import { ECOMMERCE_TIERS } from "@/lib/cart"
import { ecommerceFreePlan } from "@/lib/plans"
import { hasEcommercePlan, planAccess } from "@/lib/subscription"

/**
 * The eCommerce area opens on an eCommerce plan, or on the 30-day free trial
 * that the free card starts. Everyone else gets the plans in its place, so a
 * company never lands on a store it can't sell from yet.
 */
export function EcommercePlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)
  const call = usePlanBilling(company.id)
  const [starting, setStarting] = useState(false)

  // Loading: hold the space, so the plans don't flash before the current one is known.
  if (billing === undefined) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted/50" aria-hidden="true" />
  const access = billing ? planAccess(billing) : null
  if (hasEcommercePlan(billing) || access?.state === "trial") return <>{children}</>

  /** Starts the 30-day free trial, which is what opens the store. */
  async function startTrial() {
    // The trial starts once: a company that has already used it needs a store plan.
    if (billing && access && access.state !== "trial") {
      toast.error("The free trial has already been used. Choose a store plan to open your store.")
      return
    }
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
    <section aria-labelledby="ecommerce-plan-title" className="mt-6 text-foreground">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="ecommerce-plan-title" className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          Everything you need to sell online, in one plan
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Pick a plan to open your store and start selling.
        </p>
      </div>

      <PlanCardsRow
        tiers={ECOMMERCE_TIERS}
        popularId="ecommerce-pro"
        free={{
          ...ecommerceFreePlan,
          icon: "globe",
          price: "Free",
          ctaLabel: starting ? "Starting your trial…" : "Start free",
          onSelect: startTrial,
        }}
      />
    </section>
  )
}
