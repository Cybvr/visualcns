"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { usePolarCheckout } from "@/components/use-polar-checkout"
import { usePaystackCheckout } from "@/components/use-paystack-checkout"
import { useCart } from "@/components/dashboard/use-cart"
import { OfferCard } from "@/components/offer-card"
import { Button } from "@/components/ui/button"
import { useLocalCurrency } from "@/components/use-local-currency"
import { ENTERPRISE_GROUP, GROWTH_APP_PLAN, GROWTH_TIERS, LEGACY_PLAN_TIERS, PLAN_TIERS, serviceFor, type BillingInterval } from "@/lib/cart"
import { formatPrice, freePlan } from "@/lib/plans"
import { PLANS, planAccess, type Subscription } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Most popular" plan in each family. */
const POPULAR = new Set(["growth-max", "plan-grow"])
const FAMILIES = ["Plans", "Enterprise"] as const
export type PlanFamily = (typeof FAMILIES)[number]
const FAMILY_TIERS: Record<PlanFamily, typeof GROWTH_TIERS> = { Plans: PLAN_TIERS, Enterprise: GROWTH_TIERS }
/** The plan a company is on now, if it bought one and it hasn't run out. Includes the retired Marketing, Sites and eCommerce plans. */
export function activeGrowthTier(billing: Subscription | null | undefined) {
  const access = billing ? planAccess(billing) : null
  if (!access || (access.state !== "active" && access.state !== "grace")) return null
  return [...PLAN_TIERS, ...GROWTH_TIERS, ...LEGACY_PLAN_TIERS].find((tier) => tier.id === billing?.growthTier) ?? null
}

/** A free way in, shown as a button above the plans, e.g. "Continue with free". */
export type FreePlanCard = {
  label: string
  onSelect: () => void | Promise<void>
  busy?: boolean
}

/**
 * The plans (Plans, and Enterprise with Pass, Pulse and Gaia) as cards that go in the
 * company's cart. `free` adds a button above them; `onBeforeSubscribe` runs
 * before going to the cart.
 */
export function PlanPricing({ billing, seats = null, free, showFreeTier = false, onBeforeSubscribe, header }: {
  companyId?: string
  billing: Subscription | null | undefined
  seats?: number | null
  free?: FreePlanCard
  showFreeTier?: boolean
  onBeforeSubscribe?: () => Promise<void>
  /** Shown above the plans. */
  header?: ReactNode
}) {
  const page = useOptionalCompanyPage()
  const pricingBase = page ? `/dashboard/${encodeURIComponent(page.company.slug || page.company.id)}/pricing` : "/pricing"
  const router = useRouter()
  const { add, has } = useCart()
  const currency = useLocalCurrency()
  const [busy, setBusy] = useState("")
  const [interval, setInterval] = useState<BillingInterval>("monthly")
  const polar = usePolarCheckout()
  const cartHref = page ? `/dashboard/${encodeURIComponent(page.company.slug || page.company.id)}/cart` : "/cart"
  const paystack = usePaystackCheckout(cartHref.replace(/\/cart$/, "/checkout"))
  const current = activeGrowthTier(billing)
  // The plans (do it yourself: Marketing, Sites and eCommerce) or Growth (our team does it); opens on Growth for a Growth customer.
  const [family, setFamily] = useState<PlanFamily>(() => (current?.group === ENTERPRISE_GROUP ? "Enterprise" : "Plans"))
  const tiers = FAMILY_TIERS[family]
  const showFreeCard = showFreeTier && family === "Plans"
  const access = billing ? planAccess(billing) : null
  const freeIsCurrent = billing !== undefined && access?.state !== "active" && access?.state !== "grace"
  const trialEnded = access?.state === "paused" && (billing?.trialEndsAt?.toMillis() ?? Infinity) <= Date.now()

  async function choose(id: string) {
    setBusy(id)
    try {
      await onBeforeSubscribe?.()
      // Dollars go straight to Polar for the plan; Naira straight to Paystack, or the cart for guests.
      if (currency === "USD") {
        await polar.open(id)
        setBusy("")
        return
      }
      if (await paystack.open(id)) return
      add(id)
      router.push(cartHref)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setBusy("")
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {header}
          <div className="inline-flex shrink-0 rounded-lg bg-muted p-0.5 text-xs font-medium" role="tablist" aria-label="Plan type">
            {FAMILIES.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                onClick={() => setFamily(option)}
                aria-selected={family === option}
                className={cn("rounded-md px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring", family === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <div className="inline-flex shrink-0 rounded-lg bg-muted p-0.5 text-xs font-medium" role="group" aria-label="Billing">
          {(["monthly", "yearly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setInterval(option)}
              aria-pressed={interval === option}
              className={cn("rounded-md px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring", interval === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {option === "monthly" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
      </div>

      {free && (
        <Button type="button" variant="outline" className="h-10" disabled={busy !== "" || free.busy} onClick={() => void free.onSelect()}>
          {free.busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {free.label}
        </Button>
      )}

      {/* Phones: a swipeable row with the next plan peeking in. Wider screens: three across. */}
      <div className={cn("scrollbar-none -mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pt-2 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:overflow-visible md:px-0 [&>*]:w-[82%] [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto", showFreeCard ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3")}>
        {showFreeCard && (
          <OfferCard
            title={freePlan.title}
            description={freePlan.description}
            features={trialEnded || !freeIsCurrent ? freePlan.features.slice(2) : freePlan.features}
            price="Free"
            badge={freeIsCurrent ? "Current" : undefined}
            highlighted={freeIsCurrent}
            ctaLabel={trialEnded ? "Trial Ended" : "Free"}
            ctaDisabled
          />
        )}
        {tiers.map((listed) => {
          const tier = serviceFor(listed, interval)
          const staff = PLANS[GROWTH_APP_PLAN[listed.id] ?? "business"].staff
          const isCurrent = current?.id === listed.id
          const tooSmall = seats !== null && seats > staff
          const popular = POPULAR.has(listed.id)
          const inCart = has(tier.id)
          // On auto-renew already: buying the same plan again would charge twice.
          const renewing = isCurrent && Boolean(billing?.subscriptionCode || billing?.polarSubscriptionId) && billing?.status !== "cancelled"
          return (
            <OfferCard
              key={listed.id}
              title={tier.name}
              description={tier.description ?? tier.scope}
              features={tier.features ?? []}
              maxFeatures={5}
              moreHref={`${pricingBase}/${family.toLowerCase()}`}
              price={formatPrice(tier.price, currency)}
              badge={isCurrent ? "Current" : popular ? "Most popular" : undefined}
              highlighted={isCurrent}
              ctaLabel={busy === tier.id ? "Opening checkout…" : tooSmall ? `You have ${seats} staff` : renewing ? "Your plan" : isCurrent ? "Renew" : inCart ? "View cart" : "Get started"}
              ctaDisabled={busy !== "" || Boolean(free?.busy) || tooSmall || renewing}
              onCtaClick={() => void choose(tier.id)}
            />
          )
        })}
      </div>

      <p className="surface-caption text-center">
        {currency === "USD" ? "Prices in US dollars. Tax may apply." : "Prices in Naira. VAT may apply."} Plans renew automatically. Cancel any time from Manage billing.
      </p>
    </div>
  )
}
