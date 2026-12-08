import Link from "next/link"
import Image from "next/image"
import { ArrowRight } from "lucide-react"

import { AuthProvider } from "@/components/auth-provider"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { NewsSection } from "@/components/news-section"
import { OtherProducts } from "@/components/product-other-products"
import { ProductSectionIcon } from "@/components/product-section-icon"
import { PricingView } from "@/components/pricing-view"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { getBlogPosts } from "@/lib/blog"
import type { Product } from "@/lib/products"
import { cn } from "@/lib/utils"

/**
 * The product page, built from the Sites layout: every section is optional, so
 * a full product like Sites and a lean one like Sentinel use the same frame.
 */
export function ProductPage({ product }: { product: Product }) {
  const page = product.page
  if (!page) return null

  const Logo = product.logo
  const onPhoto = Boolean(page.banner)

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Header />

      <main>
        {/* Hero: a banner photo when the product has one, else the gradient. */}
        <section className={cn("relative isolate overflow-hidden bg-foreground", onPhoto ? "text-white" : "text-background")}>
          {page.banner ? (
            <>
              <Image src={page.banner.src} alt={page.banner.alt} fill priority sizes="100vw" className="-z-20 object-cover" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/40 to-black/20" aria-hidden />
            </>
          ) : (
            <div
              className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_80%_30%,rgba(59,130,246,0.25),transparent),radial-gradient(50%_60%_at_10%_90%,rgba(16,185,129,0.2),transparent)]"
              aria-hidden
            />
          )}
          <div className={cn("mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-36 md:px-8 md:pb-24 md:pt-44", page.image && "md:grid-cols-[1.1fr_0.9fr]")}>
            <div>
              <span className="mb-6 inline-flex items-center gap-3">
                <Logo className="size-11" />
                <span className="text-2xl font-semibold tracking-tight">{product.name}</span>
              </span>
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">{page.headline}</h1>
              <p className={cn("mt-6 max-w-md text-lg", onPhoto ? "text-white/85" : "opacity-85")}>{page.description}</p>
              {page.bullets && (
                <ul className="mt-6 max-w-md space-y-2">
                  {page.bullets.map((bullet) => (
                    <li key={bullet} className={cn("flex items-start gap-3 text-sm md:text-base", onPhoto ? "text-white/85" : "opacity-85")}>
                      <span className="mt-2 size-2 shrink-0 rounded-full bg-emerald-400" aria-hidden />
                      {bullet}
                    </li>
                  ))}
                </ul>
              )}
              {page.heroCtas && page.heroCtas.length > 0 && (
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                  {page.heroCtas.map((cta) =>
                    cta.style === "link" ? (
                      <Link
                        key={`${cta.label}-${cta.href}`}
                        href={cta.href}
                        className={cn("font-medium underline-offset-4 hover:underline", onPhoto ? "text-white/85" : "opacity-85")}
                      >
                        {cta.label}
                      </Link>
                    ) : (
                      <Link
                        key={`${cta.label}-${cta.href}`}
                        href={cta.href}
                        className={cn(
                          "inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 font-medium outline-none transition-opacity hover:opacity-90 focus-visible:ring-2",
                          onPhoto ? "bg-white text-black focus-visible:ring-white" : "bg-background text-foreground focus-visible:ring-background",
                        )}
                      >
                        {cta.label} <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    ),
                  )}
                </div>
              )}
            </div>
            {page.image && (
              <Image
                src={page.image.src}
                alt={page.image.alt}
                width={1024}
                height={1024}
                priority
                sizes="(min-width: 768px) 40vw, 100vw"
                className="mx-auto w-full max-w-md rounded-3xl md:max-w-none"
              />
            )}
          </div>
        </section>

        {/* What it is */}
        {page.content && page.content.length > 0 && (
          <section className="mx-auto max-w-3xl px-4 pb-0 pt-8 md:px-8 md:pt-12">
            {page.content.map((paragraph) => (
              <p key={paragraph} className="mt-5 text-lg leading-8 text-muted-foreground first:mt-0">{paragraph}</p>
            ))}
          </section>
        )}

        {/* What it does */}
        {page.sections && page.sections.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pb-8 pt-16 md:px-8 md:pb-10 md:pt-24">
            <h2 className="max-w-2xl font-semibold tracking-tight">{page.sectionsTitle ?? "Features"}</h2>
            {page.sectionsIntro && <p className="mt-4 max-w-2xl text-muted-foreground">{page.sectionsIntro}</p>}
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.sections.map((section) => (
                <div key={section.title} className="rounded-2xl border border-border p-6">
                  <ProductSectionIcon name={section.icon} className="size-5 text-primary" />
                  <h3 className="mt-4 text-lg font-semibold">{section.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{section.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Plans */}
        {page.plans && (
          <section id="plans" className="scroll-mt-24 bg-muted/40">
            <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
              <h2 className="font-semibold tracking-tight">{page.plans.title}</h2>
              <p className="mb-8 mt-4 max-w-2xl text-muted-foreground">{page.plans.description}</p>
              <AuthProvider>
                <PricingView cartHref="/cart" freeHref={`/signup?product=${encodeURIComponent(page.plans.group.toLowerCase())}`} only={page.plans.group} />
              </AuthProvider>
            </div>
          </section>
        )}

        {/* Steps */}
        {page.steps && page.steps.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
            <h2 className="font-semibold tracking-tight">{page.stepsTitle ?? "How it works"}</h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {page.steps.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-border p-6">
                  <span className="flex size-8 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* FAQ */}
        {page.faqs && page.faqs.length > 0 && (
          <section className="bg-muted/40">
            <div className="mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-24">
              <h2 className="font-semibold tracking-tight">Common questions</h2>
              <Accordion type="single" collapsible className="mt-8">
                {page.faqs.map((faq) => (
                  <AccordionItem key={faq.question} value={faq.question}>
                    <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </section>
        )}

        <NewsSection posts={getBlogPosts()} />

        <OtherProducts currentSlug={product.slug} />

        {/* Closing */}
        {page.closing && (
          <section className="px-4 pb-16 pt-8 md:px-8 md:pb-24 md:pt-10">
            <div className="mx-auto max-w-6xl rounded-3xl bg-foreground px-6 py-14 text-center text-background md:px-12">
              <h2 className="font-semibold tracking-tight">{page.closing.title}</h2>
              <p className="mx-auto mt-4 max-w-xl opacity-80">{page.closing.body}</p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={page.closing.ctaHref}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 font-medium text-foreground transition-opacity hover:opacity-90"
                >
                  {page.closing.ctaLabel} <ArrowRight className="size-4" aria-hidden />
                </Link>
                {page.closing.secondaryHref && page.closing.secondaryLabel && (
                  <Link
                    href={page.closing.secondaryHref}
                    className="inline-flex h-12 items-center justify-center rounded-full border border-background/30 px-6 font-medium transition-colors hover:bg-background/10"
                  >
                    {page.closing.secondaryLabel}
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
