import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { GuideShelf, guideSlugs, checkSlug } from "@/components/guide-shelf"
import type { ReactNode } from "react"

import { BrandPattern } from "@/components/brand-pattern"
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
      <section className={`${container} py-16`}>
        <h2 className="mb-6">Frequently asked questions</h2>
        {[
          ["Do I need marketing experience?", "No. Tell Gaia what you sell or what happened today in your own words. It suggests who to reach, writes the drafts and leaves the final call to you."],
          ["Does Gaia message customers or post on its own?", "No. Replies, emails, social posts and ads stay as drafts until you approve them."],
          ["Is this only for shops and bakeries?", "No. Any business with a website can use VisualCNS, from local service businesses to growing B2B teams running outreach and paid campaigns."],
          ["I already post on social media. What else does this help with?", "People looking to buy also check your website, Google listing, reviews and response speed. VisualCNS keeps those pieces consistent with what you post."],
        ].map(([question, answer]) => (
          <details key={question} className="max-w-[45.5rem] border-b py-5">
            <summary className="cursor-pointer font-semibold">{question}</summary>
            <p className="mt-3 text-muted-foreground">{answer}</p>
          </details>
        ))}
      </section>
      <section aria-labelledby="home-cta" className="relative isolate overflow-hidden text-white">
        <BrandPattern tone="deep" className="absolute inset-0 -z-10" />
        <div className={`${container} flex flex-col gap-6 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-20`}>
          <div>
            <h2 id="home-cta">
              Create an account and connect your website
            </h2>
            <p className="mt-2">Gaia will put together your first set of research and drafts for you to review and edit.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" size="lg" className="border-white bg-white text-black hover:bg-white/90 hover:text-black">
              <Link href="/gaia">Get started with Gaia <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="text-white hover:bg-white/15 hover:text-white">
              <Link href="/contact">Talk to our team</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
