import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { GuideShelf, guideSlugs, checkSlug } from "@/components/guide-shelf"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { EditorialNewsSection } from "@/components/news-section"
import type { BlogPost } from "@/lib/blog"

/**
 * The end of the home page story, after the tools and the four stages:
 * the plans, news and case studies, then one ask.
 */
export function HomeSections({ pricing, news }: { pricing: ReactNode; news: BlogPost[] }) {
  const container = "mx-auto max-w-7xl px-4 sm:px-8 md:px-20"

  return (
    <div className="w-full">
      {pricing}

      <div className={`${container} pb-8`}>
        {/* News, then the case studies as proof, in one section. */}
        <section className="py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2>Free tools &amp; guides</h2>
            <Link className="text-primary hover:underline" href="/blog">Explore the blog →</Link>
          </div>
          <GuideShelf posts={news} />
        </section>
        <EditorialNewsSection posts={news.filter(post => !guideSlugs.includes(post.slug) && post.slug !== checkSlug)} productLabel="Changelog" caseStudies />

        {/* Closing: the premise once more, then one button. */}
        <section aria-labelledby="home-cta" className="border-t border-border py-20 text-center md:py-28">
          <h2 id="home-cta" className="mx-auto max-w-3xl tracking-[-0.03em] text-foreground">
            What do people find when they look for you?
          </h2>
          <Button asChild size="lg" className="mt-5 h-12 rounded-full px-6">
            <Link href="/gaia">Get started with Gaia <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </section>
      </div>
    </div>
  )
}
