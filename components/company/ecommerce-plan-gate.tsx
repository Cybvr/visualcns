"use client"

import type { ReactNode } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { PlanCardsRow } from "@/components/company/plan-cards-row"
import { ECOMMERCE_TIERS } from "@/lib/cart"
import { ecommerceFreePlan } from "@/lib/plans"
import { hasEcommercePlan } from "@/lib/subscription"

/**
 * The eCommerce area only opens for a company on one of the eCommerce plans.
 * Everyone else gets the plans in its place, so a new company never lands on a
 * store it can't sell from yet.
 */
export function EcommercePlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)

  // Loading: hold the space, so the plans don't flash before the current one is known.
  if (billing === undefined) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted/50" aria-hidden="true" />
  if (hasEcommercePlan(billing)) return <>{children}</>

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
        free={{ ...ecommerceFreePlan, icon: "globe", price: "Free", ctaLabel: "Start free" }}
      />
    </section>
  )
}
