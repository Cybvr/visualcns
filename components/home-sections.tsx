import Link from "next/link"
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
        <EditorialNewsSection posts={news} productLabel="Changelog" caseStudies />

        {/* Closing: the premise once more, then one button. */}
        <section aria-labelledby="home-cta" className="border-t border-border py-20 text-center md:py-28">
          <h2 id="home-cta" className="mx-auto max-w-3xl tracking-[-0.03em] text-foreground">
            The marketing platform
            <br />
            to own the customer journey
          </h2>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">
            Know what your customers want, see where you stand, and reach them before your competitors do.
          </p>
          <Button asChild className="mt-8 rounded-md">
            <Link href="/signup">Get started</Link>
          </Button>
        </section>
      </div>
    </div>
  )
}
