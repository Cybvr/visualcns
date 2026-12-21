import type { Metadata } from "next"
import Link from "next/link"
import { Check } from "lucide-react"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PageHeading } from "@/components/page-heading"
import { PricingView } from "@/components/pricing-view"
import { Button } from "@/components/ui/button"
import { ENTERPRISE_GROUP } from "@/lib/cart"
import { products } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "Enterprise",
  description: "Security and intelligence products for businesses: visitor sign-in, compliance screening, market research, rate alerts and project audits, run by our team.",
  path: "/enterprise",
})

const ENTERPRISE_SLUGS = new Set(["pass", "compliance-search", "market-research", "sentinel", "thesis-audit"])

/** What Enterprise actually runs for a customer: the Security and Intelligence products. */
const ENTERPRISE_PRODUCTS = products.filter((product) => ENTERPRISE_SLUGS.has(product.slug))

/**
 * The done-for-you side of VisualCNS, in its own dark room: the products we run
 * for a business (Pass, Compliance Search, Market Research, Sentinel, ThesisAudit)
 * and the plans and development work behind them.
 */
export default function EnterprisePage() {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <Header />

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pb-6 pt-32 sm:px-8 md:px-20 md:pb-10 md:pt-40">
          <PageHeading
            title="Enterprise"
            subtitle="The products we build and run for a business: security on the door and the register, intelligence on the markets you buy and sell in. Our team sets them up and keeps them going."
          />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg"><Link href="/contact">Talk to sales</Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link href="#plans">See plans</Link></Button>
          </div>
        </section>

        {/* The products, in the same picture-and-words rhythm as the home page. */}
        <section aria-label="Enterprise products" className="mx-auto max-w-7xl px-4 py-14 sm:px-8 md:px-20 md:py-20">
          <div className="space-y-14 md:space-y-20">
            {ENTERPRISE_PRODUCTS.map((product, index) => {
              const Logo = product.logo
              const sections = product.page?.sections ?? []
              return (
                <div key={product.slug} className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12">
                  <div className={`aspect-[16/11] overflow-hidden rounded-[0.75rem] ${index % 2 ? "md:order-2" : ""}`}>
                    <div className="flex size-full items-center justify-center border border-border bg-gradient-to-br from-primary/25 via-primary/5 to-transparent">
                      <Logo className="size-20 md:size-28" />
                    </div>
                  </div>
                  <div className={index % 2 ? "md:order-1" : ""}>
                    <p className="font-mono text-[0.6875rem] uppercase tracking-[0.24em] text-muted-foreground">{product.group}</p>
                    <h2 className="mt-2 text-2xl tracking-[-0.02em] text-foreground md:text-3xl">{product.name}</h2>
                    <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground md:text-lg md:leading-8">{product.blurb}</p>
                    {sections.length > 0 && (
                      <ul className="mt-5 space-y-2.5">
                        {sections.map((section) => (
                          <li key={section.title} className="flex gap-3 text-sm text-muted-foreground md:text-base">
                            <Check className="mt-0.5 size-4 shrink-0 text-primary md:size-5" aria-hidden="true" />
                            <span>{section.title}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Button asChild variant="outline" className="mt-6 rounded-full">
                      <Link href={product.href}>Learn more</Link>
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* The plans that include them, plus the development work. */}
        <section id="plans" className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-16 pt-4 sm:px-8 md:px-20 md:pb-24">
          <h2 className="tracking-[-0.03em] text-foreground">Plans and development</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Every Enterprise plan carries Pass, Gaia and our team&apos;s work on your marketing. When you need a site, an app or a platform built, that sits here too.
          </p>
          <div className="mt-8">
            <PricingView cartHref="/cart" freeHref="/signup" tabs={[ENTERPRISE_GROUP, "Development"]} />
          </div>
        </section>

        {/* Closing */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-8 md:px-20 md:pb-28">
          <div className="rounded-3xl border border-border bg-card px-6 py-14 text-center md:px-12">
            <h2 className="font-semibold tracking-tight">Set it up around your team</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Tell us what you sell and who you screen, and we will put the right products in front of the right people.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg"><Link href="/contact">Book a call</Link></Button>
              <Button asChild size="lg" variant="outline" className="rounded-full"><Link href="/pricing">See pricing</Link></Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
