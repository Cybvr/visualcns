"use client"

import { useState, type ReactNode } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { usePlanCheckout } from "@/components/company/use-plan-checkout"
import { useCart } from "@/components/dashboard/use-cart"
import { OfferCard } from "@/components/offer-card"
import { PLAN_CARD_ROW } from "@/components/plan-card-row"
import { ECOMMERCE_TIERS, serviceFor, type BillingInterval } from "@/lib/cart"
import { ecommerceFreePlan, formatPrice } from "@/lib/plans"
import { hasEcommercePlan } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/**
 * The eCommerce area only opens for a company on one of the eCommerce plans.
 * Everyone else gets the plans in its place, like the Marketing plans on the
 * pricing page, so a new company never lands on a store it can't sell from yet.
 */
export function EcommercePlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)
  const { choose, busy, companyPath, currency } = usePlanCheckout()
  const { has } = useCart()
  const [interval, setInterval] = useState<BillingInterval>("monthly")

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

      <div className="mt-6 flex justify-center">
        <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-medium" role="group" aria-label="Billing">
          {(["monthly", "yearly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setInterval(option)}
              aria-pressed={interval === option}
              className={cn("rounded-md px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring", interval === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {option === "monthly" ? "Monthly" : <>Yearly <span className="ml-1 font-semibold text-emerald-600">2 months free</span></>}
            </button>
          ))}
        </div>
      </div>

      {/* The same plan cards as the pricing page, so the tiers look the same wherever they are sold. */}
      <div className={cn("mt-5 pt-3 xl:grid-cols-4", PLAN_CARD_ROW)}>
        <OfferCard
          title={ecommerceFreePlan.title}
          icon="globe"
          price="Free"
          description={ecommerceFreePlan.description}
          features={ecommerceFreePlan.features}
          ctaLabel="Start free"
          ctaHref={companyPath}
        />
        {ECOMMERCE_TIERS.map((listed, index) => {
          const tier = serviceFor(listed, interval)
          const popular = index === 1
          const inCart = has(tier.id)
          return (
            <OfferCard
              key={listed.id}
              badge={popular ? "Most popular" : undefined}
              featured={popular}
              title={tier.name}
              icon={tier.icon}
              price={formatPrice(tier.price, currency)}
              description={tier.description ?? tier.scope}
              features={tier.features ?? []}
              ctaLabel={busy === tier.id ? "Opening checkout…" : inCart ? "View cart" : "Get started"}
              ctaHref={`${companyPath}/cart`}
              onCtaClick={(event) => {
                event.preventDefault()
                if (busy !== "") return
                void choose(tier.id)
              }}
            />
          )
        })}
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        {currency === "USD" ? "Prices in US dollars." : "Prices in Naira."} Plans renew automatically. Cancel any time.
      </p>
    </section>
  )
}
