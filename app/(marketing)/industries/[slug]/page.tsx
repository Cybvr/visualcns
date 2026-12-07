import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import Link from "next/link"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { NewsSection } from "@/components/news-section"
import { ProductCarousel } from "@/components/product-other-products"
import { getBlogPosts } from "@/lib/blog"
import { getIndustries, getIndustryBySlug } from "@/lib/industries"
import { productsForIndustry } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const industry = getIndustryBySlug(slug)
  if (!industry) return {}
  return publicPageMetadata({
    title: `${industry.name} | VisualCNS`,
    description: industry.description,
    path: `/industries/${slug}`,
  })
}

export function generateStaticParams() {
  return getIndustries().map((industry) => ({ slug: industry.slug }))
}

export default async function IndustryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const industry = getIndustryBySlug(slug)
  if (!industry) notFound()

  const related = productsForIndustry(industry.slug)

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Header />

      <main>
        {/* Banner */}
        <section className="relative isolate overflow-hidden bg-foreground text-background">
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_80%_30%,rgba(59,130,246,0.25),transparent),radial-gradient(50%_60%_at_10%_90%,rgba(16,185,129,0.2),transparent)]"
            aria-hidden
          />
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-36 md:px-8 md:pb-24 md:pt-44">
            <Link href="/industries" className="inline-flex items-center gap-2 text-sm opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:underline">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Industries
            </Link>
            <h1 className="mt-8 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">{industry.name}</h1>
            <p className="mt-6 max-w-xl text-lg opacity-85">{industry.headline}</p>
          </div>
        </section>

        {/* Why it matters */}
        <section className="mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-24">
          {industry.body.map((paragraph) => (
            <p key={paragraph} className="mt-5 text-lg leading-8 text-muted-foreground first:mt-0">{paragraph}</p>
          ))}
          <p className="mt-6 text-lg leading-8 text-foreground">{industry.outro.body}</p>
          <div className="mt-8">
            <Link
              href={industry.outro.ctaHref}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-6 font-medium text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {industry.outro.ctaLabel} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {industry.sources?.length ? (
            <div className="mt-10 border-t border-border pt-4">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.24em] text-muted-foreground">Sources</p>
              <ul className="mt-3 space-y-1.5">
                {industry.sources.map((source) => (
                  <li key={source.href}>
                    <a href={source.href} target="_blank" rel="noreferrer" className="text-xs leading-5 text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground">
                      {source.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <NewsSection posts={getBlogPosts()} />

        <ProductCarousel heading="Products for this industry" description="The products that fit how this industry works." slugs={related.map((product) => product.slug)} />
      </main>

      <Footer />
    </div>
  )
}
