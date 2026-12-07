"use client"

import { useState } from "react"

import { usePlanCheckout } from "@/components/company/use-plan-checkout"
import { useCart } from "@/components/dashboard/use-cart"
import { OfferCard } from "@/components/offer-card"
import { PLAN_CARD_ROW } from "@/components/plan-card-row"
import { serviceFor, type BillingInterval, type CartService } from "@/lib/cart"
import { formatPrice } from "@/lib/plans"
import { cn } from "@/lib/utils"

/** The free way in, shown as the first card in a plan row. Without onSelect it links to the company page. */
export type GateFreeCard = {
  title: string
  icon: string
  price: string
  description: string
  features: string[]
  ctaLabel: string
  onSelect?: () => void | Promise<void>
}

/**
 * The plan cards, exactly as the pricing page shows them: a billing switch over
 * a swipeable row of plans that buy through Polar, Paystack or the company cart.
 * Shared by the eCommerce, Marketing and Sites gates.
 */
export function PlanCardsRow({ tiers, popularId, free }: { tiers: CartService[]; popularId?: string; free?: GateFreeCard }) {
  const { choose, busy, companyPath, currency } = usePlanCheckout()
  const { has } = useCart()
  const [interval, setInterval] = useState<BillingInterval>("monthly")

  return (
    <>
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
        {free && (
          <OfferCard
            title={free.title}
            icon={free.icon}
            price={free.price}
            description={free.description}
            features={free.features}
            ctaLabel={free.ctaLabel}
            ctaHref={companyPath}
            onCtaClick={free.onSelect ? (event) => { event.preventDefault(); void free.onSelect?.() } : undefined}
          />
        )}
        {tiers.map((listed) => {
          const tier = serviceFor(listed, interval)
          const popular = listed.id === popularId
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
    </>
  )
}
