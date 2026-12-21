import type { ReactNode } from "react"

import { EmailStartForm } from "@/components/email-start-form"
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

        {/* Closing: the same ask the page opened with. */}
        <section aria-labelledby="home-cta" className="border-t border-border py-20 md:py-28">
          <h2
            id="home-cta"
            className="tracking-[-0.03em] text-foreground"
          >
            Start with your website
            <span className="text-primary">.</span>
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <EmailStartForm id="cta-email" className="border-border bg-card" />
          </div>
        </section>
      </div>
    </div>
  )
}
