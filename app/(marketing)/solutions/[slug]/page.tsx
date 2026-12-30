import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import Link from "next/link"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { NewsSection } from "@/components/news-section"
import { ProductCarousel } from "@/components/product-other-products"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { getBlogPosts } from "@/lib/blog"
import { stageProducts } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { getSolutionBySlug, getSolutions } from "@/lib/solutions"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const solution = getSolutionBySlug(slug)
  if (!solution) return {}
  return publicPageMetadata({
    title: `${solution.name} | VisualCNS`,
    description: solution.description,
    path: `/solutions/${slug}`,
  })
}

export function generateStaticParams() {
  return getSolutions().map((solution) => ({ slug: solution.slug }))
}

export default async function SolutionDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const solution = getSolutionBySlug(slug)
  if (!solution) notFound()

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
            <Link href="/solutions" className="inline-flex items-center gap-2 opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:underline">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Solutions
            </Link>
            <h1 className="mt-8 max-w-3xl">{solution.name}</h1>
            <p className="mt-6 max-w-2xl opacity-90">{solution.headline}</p>
            <p className="mt-4 max-w-2xl opacity-75">{solution.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-background"
              >
                Get started <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={solution.outro.ctaHref}
                className="opacity-85 underline-offset-4 hover:underline"
              >
                {solution.outro.ctaLabel}
              </Link>
            </div>
          </div>
        </section>

        {/* Overview */}
        <section className="mx-auto max-w-3xl px-4 pb-8 pt-16 md:px-8 md:pb-10 md:pt-24">
          {solution.body.map((paragraph) => (
            <p key={paragraph} className="mt-5 text-muted-foreground first:mt-0">{paragraph}</p>
          ))}
        </section>

        {/* What this covers */}
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
          <h2 className="max-w-2xl">What this covers</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {solution.highlights.map((item) => (
              <div key={item.title} className="rounded-2xl border border-border p-6">
                <h3>{item.title}</h3>
                <p className="mt-2 text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
            <h2>How it works</h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {solution.steps.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-border bg-background p-6">
                  <span className="flex size-8 items-center justify-center rounded-full bg-foreground text-background">
                    {index + 1}
                  </span>
                  <h3 className="mt-4">{step.title}</h3>
                  <p className="mt-2 text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-24">
          <h2>Common questions</h2>
          <Accordion type="single" collapsible className="mt-8">
            {solution.faqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* Products */}
        <ProductCarousel heading="Platform" slugs={stageProducts.map((product) => product.slug)} />

        <NewsSection title="Practical guides" posts={getBlogPosts().filter(post => post.categories.includes("Guides") && post.url !== solution.outro.ctaHref).slice(0, 4)} />

        {/* Closing */}
        <section className="px-4 pb-16 pt-8 md:px-8 md:pb-24 md:pt-10">
          <div className="mx-auto max-w-6xl rounded-3xl bg-foreground px-6 py-14 text-center text-background md:px-12">
            <h2>Ready to get started?</h2>
            <p className="mx-auto mt-4 max-w-xl opacity-80">
              See what customers currently find when they look you up, then build from there with VisualCNS.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 text-foreground transition-opacity hover:opacity-90"
              >
                Create an account <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={solution.outro.ctaHref}
                className="inline-flex h-12 items-center justify-center rounded-full border border-background/30 px-6 transition-colors hover:bg-background/10"
              >
                {solution.outro.ctaLabel}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
