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
          ["Does Gaia message customers or post on its own?", "No. Replies, outreach emails, social posts, review responses, and payment requests stay as drafts until you review and approve them."],
          ["Do I need marketing or tech experience to use VisualCNS?", "No. Tell Gaia what happened today or what you sell in your own words. It figures out the audiences, drafts the copy, and suggests the next step."],
          ["I already post on social media. What does VisualCNS do differently?", "Posting is only one piece. VisualCNS connects the whole loop: finding new buyers, replying faster across channels, getting more Google reviews, following up with past customers, and cutting down daily admin."],
          ["What kinds of businesses is this built for?", "Any small business trying to grow—whether you run a local shop, salon, restaurant, bakery, clinic, or a B2B service firm winning clients online."],
          ["Can I start free before committing to a plan?", "Yes. Start on the Free plan with 1 business project, Gaia, up to 25 new leads a month, and visitor sign-in for up to 5 staff, then upgrade when you need more capacity."],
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
              Tell Gaia about your business and see your first week’s work drafted
            </h2>
            <p className="mt-2">Connect your website—or just describe what you do—and VisualCNS will prepare leads, replies, and next steps for you to review.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" size="lg" className="border-white bg-white text-black hover:bg-white/90 hover:text-black">
              <Link href="/gaia">Get started free <ArrowRight aria-hidden="true" /></Link>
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
