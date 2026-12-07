"use client"

import Link from "next/link"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { usePlanCheckout } from "@/components/company/use-plan-checkout"
import { useCart } from "@/components/dashboard/use-cart"
import { OfferCard } from "@/components/offer-card"
import { PLAN_CARD_ROW } from "@/components/plan-card-row"
import { MARKETING_TIERS, serviceFor, type BillingInterval } from "@/lib/cart"
import { formatPrice, marketingFreePlan } from "@/lib/plans"
import { planAccess } from "@/lib/subscription"
import { cn } from "@/lib/utils"

const POPULAR = "marketing-pro"

/**
 * Marketing starts at the plans, not at the website screen: a company with no
 * plan (or one that has lapsed) sees the Marketing plans first, and the site
 * input opens once there is a trial or a paid plan behind it.
 */
export function MarketingPlanGate({ children }: { children: ReactNode }) {
  const { company } = useCompanyPage()
  const billing = useSubscription(company.id)
  const call = usePlanBilling(company.id)
  const { choose, busy, companyPath, currency } = usePlanCheckout()
  const { has } = useCart()
  const [starting, setStarting] = useState(false)
  const [interval, setInterval] = useState<BillingInterval>("monthly")

  // Loading: hold the space, so the plans don't flash before the current one is known.
  if (billing === undefined) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted/50" aria-hidden="true" />
  if (billing && planAccess(billing).allowed) return <>{children}</>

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

      <div className={cn("mt-5 pt-3 xl:grid-cols-4", PLAN_CARD_ROW)}>
        <OfferCard
          title={marketingFreePlan.title}
          icon="pulse"
          price="Free"
          description={marketingFreePlan.description}
          features={marketingFreePlan.features}
          ctaLabel={starting ? "Starting your trial…" : "Start free trial"}
          ctaHref={companyPath}
          onCtaClick={(event) => {
            event.preventDefault()
            if (starting) return
            void startTrial()
          }}
        />
        {MARKETING_TIERS.map((listed) => {
          const tier = serviceFor(listed, interval)
          const popular = listed.id === POPULAR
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
