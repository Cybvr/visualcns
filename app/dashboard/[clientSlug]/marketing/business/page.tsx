"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Globe, Palette, TrendingUp, X } from "lucide-react"

import { companyAbout, GoogleBusinessCard } from "@/components/company/google-business-card"
import { useCompanyPage } from "@/components/company/company-page-context"
import { Button } from "@/components/ui/button"
import { SupportScene } from "@/components/home-feature-illustrations"
import { useLocalCurrency } from "@/components/use-local-currency"
import { formatPrice, growthPlanRows } from "@/lib/plans"

/** The featured offer, shown above the Google listing until it is dismissed. */
const FEATURED = { key: "growth", tab: "enterprise", title: "Grow with an Enterprise plan", text: "Campaigns, content and reports handled for you every month." }
/** The cheapest paid Enterprise plan, shown as the "From" price. */
const GROWTH_FROM_PRICE = growthPlanRows.find((row) => row.service === "Pro")?.price ?? "free"
const FEATURED_DISMISSED_KEY = "home-featured-growth-dismissed"

/** Ongoing support, offered at the end of the listing's Overview. It comes with every paid Enterprise plan. */
const SUPPORT = { tab: "enterprise", title: "Keep your business running", from: GROWTH_FROM_PRICE }

/** The soft blue wash the home page puts behind its feature drawings. */
const SCENE_BACKGROUND = "bg-gradient-to-br from-primary/30 via-primary/10 to-white dark:from-primary/35 dark:via-primary/10 dark:to-white/10"

/**
 * Marketing → Business: the company's Google listing, with the quick links beside
 * it and the Enterprise offer above. The dashboard home is only the greeting.
 */
export default function BusinessPage() {
  const { company, sectionHref, canSeeVisitors, admin } = useCompanyPage()
  const [featuredDismissed, setFeaturedDismissed] = useState(true)
  const currency = useLocalCurrency()

  useEffect(() => {
    try { setFeaturedDismissed(window.localStorage.getItem(FEATURED_DISMISSED_KEY) === "1") } catch { setFeaturedDismissed(false) }
  }, [])

  function dismissFeatured() {
    setFeaturedDismissed(true)
    try { window.localStorage.setItem(FEATURED_DISMISSED_KEY, "1") } catch {}
  }

  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  // Shown first in the Google Business pill row.
  const quickActions = [
    { label: "Sites", icon: Globe, href: sectionHref("sites") },
    { label: "Brand Kit", icon: Palette, href: `${companyPath}/brand-kit` },
  ]

  const promo = (
    <Link href={`${companyPath}/pricing/${SUPPORT.tab}`} className="flex items-center gap-4 rounded-2xl bg-muted/50 p-3 transition-colors hover:bg-muted">
      <span className={`flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl p-2 ${SCENE_BACKGROUND}`}>
        <SupportScene className="size-full" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-base font-medium leading-snug text-foreground">{SUPPORT.title}</span>
        <span className="mt-1 text-sm font-semibold text-muted-foreground">From {formatPrice(SUPPORT.from, currency)}</span>
      </span>
    </Link>
  )

  return (
    <div className="mt-2">
      {!featuredDismissed && (
        <section aria-label={FEATURED.title} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-sm">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground/5 text-foreground" aria-hidden="true">
            <TrendingUp className="size-5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-base font-semibold leading-snug text-foreground">{FEATURED.title}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{FEATURED.text} From {formatPrice(GROWTH_FROM_PRICE, currency)}.</p>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href={`${companyPath}/pricing/${FEATURED.tab}`}>Get started</Link>
          </Button>
          <button type="button" onClick={dismissFeatured} aria-label="Dismiss" className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-4" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* The Google listing is for the company's own people and VisualCNS; everyone else gets just the links. */}
      <div className="mb-8 mt-6">
        {canSeeVisitors ? (
          <GoogleBusinessCard companyId={company.id} about={companyAbout(company)} pluginsHref={sectionHref("plugins")} links={quickActions} onSaveAbout={admin?.onUpdateCompany} promo={promo} />
        ) : (
          <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
            {quickActions.map(({ label, href, icon: Icon }, index) => (
              <Button key={label} size="lg" variant={index === 0 ? "default" : "outline"} className="shrink-0" asChild>
                <Link href={href}><Icon /> {label}</Link>
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
