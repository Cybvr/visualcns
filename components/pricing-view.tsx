"use client"

import { useCarouselDrag } from "@/hooks/use-carousel-drag"

import { useEffect, useState, type MouseEvent } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { OfferCard } from "@/components/offer-card"
import { useOptionalAuth } from "@/components/auth-provider"
import { PLAN_CARD_ROW } from "@/components/plan-card-row"
import { PricingCompare } from "@/components/pricing-compare"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLocalCurrency } from "@/components/use-local-currency"
import { useStripeCheckout } from "@/components/use-stripe-checkout"
import { usePaystackCheckout } from "@/components/use-paystack-checkout"
import { ENTERPRISE_GROUP, LISTED_SERVICES, PLANS_GROUP, PRICING_TABS, serviceFor, YEARLY_SAVING, type BillingInterval, type CartService } from "@/lib/cart"
import { formatPrice, freePlan } from "@/lib/plans"
import { PLAN_TIER_PREFIX, TRIAL_DAYS, TRIAL_TIER } from "@/lib/subscription"
import { cn } from "@/lib/utils"

const GROUPS = Object.values(PRICING_TABS)
const TAB_SLUG: Record<string, string> = Object.fromEntries(Object.entries(PRICING_TABS).map(([slug, group]) => [group, slug]))
/** The "Most popular" plan in each tab. */
const FEATURED_IDS = new Set(["plan-growth", "growth-max"])
/** Features per card on the home page; the rest are behind "+N more". */
const HOME_FEATURES = 6

const PLAN_COLORS = ["bg-[#fff4ed]", "bg-[#f5f4f0]", "bg-[#f9ffdf]", "bg-[#effcfe]"]

/** One line under each tab that explains it. */
const TAB_INTROS: Record<string, string> = {
  [PLANS_GROUP]: "Find leads, write emails and ads, and run your website.",
  [ENTERPRISE_GROUP]: "Our team runs your marketing and keeps everything running for you.",
  Development: "We build the site or app you've been putting off.",
}

const TRIGGER = "h-9 shrink-0 flex-none rounded-full px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground focus-visible:ring-2 focus-visible:ring-ring"

/**
 * Everything VisualCNS sells, as cards that go in the cart: the plans (Marketing, Sites and eCommerce in one),
 * Enterprise plans (which include Pass, Pulse, Gaia and support), and development work.
 */
export function PricingView({ freeHref, stickyTop, basePath, initialTab, showCompare = true, compact = false, pastelPlans = false, only, tabs }: {
  freeHref: string
  /** Offset for the comparison table's sticky header. */
  stickyTop?: string
  /** The pricing page's address; switching tabs moves to basePath/<tab>. Leave out where the address should stay put, as on the home page. */
  basePath?: string
  /** The tab's slug from the address, e.g. "development". */
  initialTab?: string
  /** The full "Compare plans" table under the plans; off where only the plan cards fit, as on the home page. */
  showCompare?: boolean
  /** Home page version: no discount field or custom quote box, and the cards swipe sideways on phones. The monthly/yearly switch still shows. */
  compact?: boolean
  /** Soft plan colors, including when shown on the dark home page. */
  pastelPlans?: boolean
  /** Show just this tab, with no tab list, e.g. "Marketing" on the Marketing Suite page. */
  only?: string
  /** The tabs to offer, in order, when a page sells a subset of everything, e.g. Enterprise and Development on /enterprise. Omit for all of them. */
  tabs?: string[]
}) {
  const pathname = usePathname() ?? "/pricing"
  const [code, setCode] = useState("")
  const signedIn = Boolean(useOptionalAuth()?.user)
  const currency = useLocalCurrency()
  const groups = only ? [only] : tabs && tabs.length > 0 ? tabs : GROUPS
  const drag = useCarouselDrag()
  const [tab, setTab] = useState<string>(only ?? PRICING_TABS[initialTab ?? ""] ?? groups[0])

  function changeTab(next: string) {
    setTab(next)
    const slug = TAB_SLUG[next]
    if (slug && basePath) window.history.replaceState(window.history.state, "", `${basePath}/${slug}${window.location.search}`)
  }
  const [interval, setInterval] = useState<BillingInterval>("monthly")
  const stripe = useStripeCheckout()
  // Click to pay: Naira through Paystack, dollars through Stripe.
  const paystack = usePaystackCheckout()
  const dollars = currency === "USD"
  // Paystack needs an account to switch the plan on, so Naira guests sign up first and come back.
  const signupHref = `/signup?next=${encodeURIComponent(basePath ?? (pathname === "/" ? "/pricing" : pathname))}`
  const buyHref = signedIn || dollars ? pathname : signupHref

  function buy(serviceId: string) {
    return (event: MouseEvent<HTMLElement>) => {
      if (!dollars && !signedIn) return
      event.preventDefault()
      if (stripe.opening || paystack.opening) return
      void (dollars ? stripe.open(serviceId) : paystack.open(serviceId, code))
    }
  }

  /** Someone new starts Starter with its free trial; anyone signed in has had theirs and buys the plan. */
  const startsTrial = (listed: CartService) => listed.id === TRIAL_TIER && !signedIn
  const trialLabel = `Start ${TRIAL_DAYS}-day trial`

  function label(serviceId: string) {
    return stripe.opening === serviceId || paystack.opening === serviceId ? "Opening payment…" : "Get started"
  }

  function ctaFor(plan: string) {
    if (plan === freePlan.title) return { href: freeHref, label: "Start free" }
    const listed = LISTED_SERVICES.find((service) => service.id === `${PLAN_TIER_PREFIX}-${plan.toLowerCase()}`)
    if (!listed) return { href: "/contact", label: "Contact sales" }
    if (startsTrial(listed)) return { href: freeHref, label: trialLabel }
    const service = serviceFor(listed, interval)
    return { href: buyHref, onClick: buy(service.id), label: label(service.id) }
  }

  function planCardClass(index: number) {
    if (!pastelPlans && (basePath !== "/pricing" || compact)) return undefined
    return cn(PLAN_COLORS[index % PLAN_COLORS.length], "border-0 text-black shadow-none [&_h3]:text-black [&_.text-muted-foreground]:text-black/60 [&_ul]:divide-y-0 [&_a]:shadow-none [&_button]:shadow-none [&_[data-slot=button]]:bg-black [&_[data-slot=button]]:text-white [&_[data-slot=button]:hover]:bg-black/85")
  }

  function card(listed: CartService, index: number) {
    const service = serviceFor(listed, interval)
    const recurring = service.price.suffix === "/mo" || service.price.suffix === "/yr"
    return (
      <OfferCard
        key={listed.id}
        className={planCardClass(index)}
        badge={FEATURED_IDS.has(listed.id) ? "Most popular" : undefined}
        title={service.name}
        price={formatPrice(service.price, currency)}
        description={service.description ?? service.scope}
        features={listed.group === ENTERPRISE_GROUP ? ["Includes Scale plan websites and marketing", ...(service.features ?? [])] : recurring || !service.timeline ? service.features ?? [] : [...(service.features ?? []), `Delivery: ${service.timeline}`]}
        ctaLabel={startsTrial(listed) ? trialLabel : label(service.id)}
        ctaHref={startsTrial(listed) ? freeHref : buyHref}
        onCtaClick={startsTrial(listed) ? undefined : buy(service.id)}
        maxFeatures={compact ? HOME_FEATURES : undefined}
        moreHref={compact ? (listed.group === PLANS_GROUP ? "/pricing" : "/enterprise") : undefined}
      />
    )
  }

  /** A row of cards: four across for the plans, three for Growth and Development; swipeable on phones on the home page. */
  function rowClass(group: string) {
    return cn(
      "grid grid-cols-1 gap-6 pt-3 md:grid-cols-2",
      group === PLANS_GROUP ? "xl:grid-cols-4" : "lg:grid-cols-3",
      compact
        ? "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&>*]:h-auto [&>*]:w-[85%] [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto"
        : PLAN_CARD_ROW,
    )
  }

  return (
    <div className="space-y-8">
      <Tabs value={tab} onValueChange={changeTab} className="gap-8">
        <div className={cn("flex flex-wrap items-center gap-4", !only && groups.length > 1 ? "justify-between" : compact ? "justify-start" : "justify-center")}>
          {!only && groups.length > 1 && (
            <TabsList aria-label="Pricing categories" className="h-auto max-w-full justify-start gap-1 overflow-x-auto rounded-full border border-border bg-muted/70 p-1 [scrollbar-width:none]">
              {groups.map((group) => <TabsTrigger key={group} value={group} className={TRIGGER}>{group}</TabsTrigger>)}
            </TabsList>
          )}
          {tab !== "Development" && (
            <div className="inline-flex rounded-full border border-border bg-muted p-[3px]" role="group" aria-label="Billing">
              {(["monthly", "yearly"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={interval === option}
                  onClick={() => setInterval(option)}
                  className={cn("rounded-full px-[14px] py-[6px] type-caption outline-none focus-visible:ring-2 focus-visible:ring-ring", interval === option ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
                >
                  {option === "monthly" ? "Monthly" : tab === PLANS_GROUP ? `Yearly (save ${YEARLY_SAVING * 100}%)` : "Yearly"}
                </button>
              ))}
            </div>
          )}
        </div>

        {!compact && signedIn && !dollars && (
          <Input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Discount code" aria-label="Discount code" autoCapitalize="characters" className="mx-auto max-w-56" />
        )}

        {groups.map((group) => (
          <TabsContent key={group} value={group}>
            {!compact && TAB_INTROS[group] && <p className="max-w-2xl text-muted-foreground">{TAB_INTROS[group]}</p>}
            <div {...(compact ? drag : {})} className={cn(rowClass(group), compact && "max-md:cursor-grab max-md:select-none max-md:active:cursor-grabbing")}>
              {group === PLANS_GROUP && (
                <OfferCard
                  className={planCardClass(0)}
                  title={freePlan.title}
                  description={freePlan.description}
                  features={freePlan.features}
                  price={formatPrice({ amount: 0 }, currency)}
                  ctaLabel="Start free"
                  ctaHref={freeHref}
                />
              )}
              {LISTED_SERVICES.filter((service) => service.group === group).map((service, index) => card(service, group === PLANS_GROUP ? index + 1 : index))}
            </div>
            {group === PLANS_GROUP && <p className={cn("mt-6 text-muted-foreground", !compact && "text-center")}>Need more? <Link href="/enterprise" className="text-primary underline underline-offset-4">Talk to us</Link></p>}
            {group === PLANS_GROUP && !compact && <p className="mt-2 text-center text-muted-foreground">30-day money-back guarantee. Cancel or upgrade whenever you want.</p>}
            {group === PLANS_GROUP && showCompare &&<div className="mt-16"><PricingCompare ctaFor={ctaFor} stickyTop={stickyTop} /></div>}
          </TabsContent>
        ))}
      </Tabs>

      {!compact && !only && (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <p>Need something custom?</p>
          <p className="text-muted-foreground">Tell us what you need and we&apos;ll send a fixed quote.</p>
        </div>
        <Button asChild><Link href="/contact">Talk to us</Link></Button>
      </div>
      )}
    </div>
  )
}
