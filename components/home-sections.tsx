import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { GuideShelf, guideSlugs, checkSlug } from "@/components/guide-shelf"
import type { ReactNode } from "react"

import { EditorialNewsSection } from "@/components/news-section"
import type { BlogPost } from "@/lib/blog"

export function HomeSections({ pricing, news }: { pricing: ReactNode; news: BlogPost[] }) {
  const container = "mx-auto max-w-7xl px-4 sm:px-8 md:px-20"

  return (
    <div className="w-full">
      {pricing}

      <div className={`${container} pb-8`}>
        {/* News, then the case studies as proof, in one section. */}
        <section className="py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2>Guides and tools</h2>
            <Link className="text-primary hover:underline" href="/blog">Explore the blog →</Link>
          </div>
          <GuideShelf posts={news} />
        </section>
        <EditorialNewsSection posts={news.filter(post => !guideSlugs.includes(post.slug) && post.slug !== checkSlug)} productLabel="Changelog" caseStudies />

      </div>
      <section aria-labelledby="home-cta" className="bg-foreground text-background">
        <div className={`${container} flex flex-col gap-6 py-9 lg:flex-row lg:items-center lg:justify-between lg:py-10`}>
          <div>
            <h2 id="home-cta">
              Create an account and connect your website
            </h2>
            <p className="mt-2">Gaia will put together your first set of research and drafts for you to review and edit.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" size="lg">
              <Link href="/gaia">Get started with Gaia <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href="/contact">Talk to our team</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
