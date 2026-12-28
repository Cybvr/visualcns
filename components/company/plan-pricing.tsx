"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { useStripeCheckout } from "@/components/use-stripe-checkout"
import { usePaystackCheckout } from "@/components/use-paystack-checkout"
import { OfferCard } from "@/components/offer-card"
import { Button } from "@/components/ui/button"
import { useLocalCurrency } from "@/components/use-local-currency"
import { ENTERPRISE_GROUP, GROWTH_APP_PLAN, GROWTH_TIERS, LEGACY_PLAN_TIERS, PLAN_TIERS, serviceFor, YEARLY_SAVING, type BillingInterval } from "@/lib/cart"
import { formatPrice, freePlan, PLAN_LIMITS } from "@/lib/plans"
import { PLANS, planAccess, type Subscription } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Most popular" plan in each family. */
const POPULAR = new Set(["growth-max", "plan-growth"])
const FAMILIES = ["Plans", "Enterprise"] as const
export type PlanFamily = (typeof FAMILIES)[number]
const FAMILY_TIERS: Record<PlanFamily, typeof GROWTH_TIERS> = { Plans: PLAN_TIERS, Enterprise: GROWTH_TIERS }
/** The plan a company is on now, if it bought one and it hasn't run out. Includes the retired Marketing, Sites and eCommerce plans. */
export function activeGrowthTier(billing: Subscription | null | undefined) {
  const access = billing ? planAccess(billing) : null
  if (!access || (access.state !== "active" && access.state !== "grace")) return null
  return [...PLAN_TIERS, ...GROWTH_TIERS, ...LEGACY_PLAN_TIERS].find((tier) => tier.id === billing?.growthTier) ?? null
}

/** A free way in, as the Free card's button, e.g. "Continue with free". */
export type FreePlanCard = {
  label: string
  onSelect: () => void | Promise<void>
  busy?: boolean
}

/**
 * The plans (Plans, and Enterprise with Pass, Pulse and Gaia) as cards that go in the
 * company's cart. `free` is what the Free card's button does; `onBeforeSubscribe` runs
 * before going to the cart.
 */
export function PlanPricing({ hideFamilyTabs = false, billing, seats = null, free, onBeforeSubscribe, header }: {
  companyId?: string
  billing: Subscription | null | undefined
  hideFamilyTabs?: boolean
  seats?: number | null
  free?: FreePlanCard
  onBeforeSubscribe?: () => Promise<void>
  /** Shown above the plans. */
  header?: ReactNode
}) {
  const page = useOptionalCompanyPage()
  const pricingBase = page ? `/dashboard/${encodeURIComponent(page.company.slug || page.company.id)}/pricing` : "/pricing"
  const router = useRouter()
  const currency = useLocalCurrency()
  const [busy, setBusy] = useState("")
  const [interval, setInterval] = useState<BillingInterval>("monthly")
  const stripe = useStripeCheckout()
  const pathname = usePathname() ?? "/pricing"
  const paystack = usePaystackCheckout()
  const current = activeGrowthTier(billing)
  const onFree = billing !== undefined && planAccess(billing).state === "paused"
  // The plans (do it yourself: Marketing, Sites and eCommerce) or Growth (our team does it); opens on Growth for a Growth customer.
  const [family, setFamily] = useState<PlanFamily>(() => (current?.group === ENTERPRISE_GROUP ? "Enterprise" : "Plans"))
  const tiers = FAMILY_TIERS[family]

  async function choose(id: string) {
    setBusy(id)
    try {
      await onBeforeSubscribe?.()
      // Dollars go to Stripe, Naira to Paystack. Naira guests sign up first.
      if (currency === "USD") {
        await stripe.open(id)
        setBusy("")
        return
      }
      if (await paystack.open(id)) return
      router.push(`/signup?next=${encodeURIComponent(pathname)}`)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setBusy("")
    }
  }

  return (
    <div className="@container space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {header}
          {!hideFamilyTabs && (
            <div className="inline-flex shrink-0 rounded-lg bg-muted p-0.5 surface-caption" role="tablist" aria-label="Plan type">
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
          )}
        </div>
        <div className="inline-flex shrink-0 rounded-lg bg-muted p-0.5 surface-caption" role="group" aria-label="Billing">
          {(["monthly", "yearly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setInterval(option)}
              aria-pressed={interval === option}
              className={cn("rounded-md px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring", interval === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {option === "monthly" ? "Monthly" : family === "Plans" ? `Yearly (save ${YEARLY_SAVING * 100}%)` : "Yearly"}
            </button>
          ))}
        </div>
      </div>

      {free && family !== "Plans" && (
        <Button type="button" variant="outline" className="h-10" disabled={busy !== "" || free.busy} onClick={() => void free.onSelect()}>
          {free.busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {free.label}
        </Button>
      )}

      {/* Phones: a swipeable row with the next plan peeking in. Wider screens: three across. */}
      <div className={cn("scrollbar-none -mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pt-2 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:overflow-visible md:px-0 [&>*]:w-[82%] [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto", family === "Plans" ? "md:grid-cols-2 @4xl:grid-cols-4" : "md:grid-cols-3")}>
        {family === "Plans" && (
          <OfferCard
            title={freePlan.title}
            description={freePlan.description}
            features={freePlan.features}
            price={formatPrice({ amount: 0 }, currency)}
            badge={onFree ? "Current" : undefined}
            highlighted={onFree}
            ctaLabel={free ? free.label : onFree ? "Your plan" : current ? "If you cancel" : "After your trial"}
            ctaDisabled={!free || busy !== "" || free.busy}
            onCtaClick={() => void free?.onSelect()}
          />
        )}
        {tiers.map((listed) => {
          const tier = serviceFor(listed, interval)
          const staff = PLAN_LIMITS[listed.id]?.seats ?? PLANS[GROWTH_APP_PLAN[listed.id] ?? "business"].staff
          const isCurrent = current?.id === listed.id
          const tooSmall = seats !== null && seats > staff
          const popular = POPULAR.has(listed.id)
          // On auto-renew already: buying the same plan again would charge twice.
          const renewing = isCurrent && Boolean(billing?.subscriptionCode || billing?.stripeSubscriptionId) && billing?.status !== "cancelled"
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
              ctaLabel={busy === tier.id ? "Opening payment…" : tooSmall ? `You have ${seats} staff` : renewing ? "Your plan" : isCurrent ? "Renew" : "Get started"}
              ctaDisabled={busy !== "" || Boolean(free?.busy) || tooSmall || renewing}
              onCtaClick={() => void choose(tier.id)}
            />
          )
        })}
      </div>
      {family === "Plans" && <p className="surface-body text-center">Need more? <Link href="/enterprise" className="text-primary underline underline-offset-2">Talk to us</Link></p>}

      <p className="surface-caption text-center">
        {currency === "USD" ? "Prices in US dollars. Tax may apply." : "Prices in Naira. VAT may apply."} Plans renew automatically. Cancel any time from Manage billing.
      </p>
    </div>
  )
}
