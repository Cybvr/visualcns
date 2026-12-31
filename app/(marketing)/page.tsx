import { GaiaStories } from "@/components/home-gaia"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { publicPageMetadata } from "@/lib/public-page-metadata"

import { Button } from "@/components/ui/button"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PwaRedirect } from "@/components/pwa-redirect"
import { HomePricing } from "@/components/home-pricing"
import { HomeSections } from "@/components/home-sections"
import { HomeLogoCarousel } from "@/components/home-logo-carousel"
import { HomeStages } from "@/components/home-stages"
import { HomeApps } from "@/components/home-apps"
import { HomeDashboardPreview } from "@/components/home-dashboard-preview"
import { getBlogPosts } from "@/lib/blog"

import "./home.css"

export const metadata = publicPageMetadata({
  title: "VisualCNS | Gaia reads your website and drafts your marketing",
  description: "VisualCNS uses Gaia to research your competitors, find people to contact, and draft your emails, social posts, ads and review replies.",
  path: "/",
})

export const revalidate = 3600

export default function HomePage() {
  return (
    <PwaRedirect>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main>
        <section aria-labelledby="home-hero-heading" className="relative isolate overflow-hidden bg-background pb-4 pt-22 text-foreground md:pt-24">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-2 md:gap-4 px-4 sm:px-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="@container min-w-0">
              <h1 id="home-hero-heading" className="home-rise home-rise-2 text-[min(8.6cqi,9svh,3.5rem)] tracking-tight">
                Gaia reads your website and drafts your marketing
              </h1>
              <p className="mt-4 max-w-lg text-muted-foreground">
                VisualCNS uses Gaia to research your competitors, find people to contact, and draft your emails, social posts, ads and review replies. Everything stays as a draft until you decide to send or publish it.
              </p>
              <Button asChild size="lg" className="mt-5 h-12 rounded-full px-6">
                <Link href="/gaia">Get started with Gaia <ArrowRight aria-hidden="true" /></Link>
              </Button>
              <a className="mt-3 block w-fit text-primary hover:underline" href="#try-gaia">See how it works ↓</a>
            </div>
            <div className="relative order-first aspect-[6/5] w-[clamp(8rem,28svh,14rem)] justify-self-start mix-blend-multiply md:order-none md:w-full">
              <Image
                src="/gaia-blue-swooshes.png"
                alt="Gaia wearing glasses and a blue shirt in front of blue swooshes"
                fill
                unoptimized
                className="object-cover object-[85%_center]"
                priority
              />
            </div>
          </div>
        </section>

        <div className="mt-4 md:mt-6">
          <HomeLogoCarousel />
        </div>

        <GaiaStories />
        <HomeStages />
        <div className="mx-auto max-w-3xl px-5 text-center">
          <h2>One project for all your campaign work</h2>
          <p className="mt-4 text-muted-foreground">Your research, competitor list, leads, emails, posts and ads stay together inside VisualCNS so you can review and edit them in one place.</p>
        </div>
        <HomeDashboardPreview />
        <HomeApps />
        <section className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="mb-6">Frequently asked questions</h2>
          {[
            ["Do I need marketing experience?", "No. Tell Gaia what you sell or what happened today in your own words. It suggests who to reach, writes the drafts and leaves the final call to you."],
            ["Does Gaia message customers or post on its own?", "No. Replies, emails, social posts and ads stay as drafts until you approve them."],
            ["Is this only for shops and bakeries?", "No. Any business with a website can use VisualCNS, from local service businesses to growing B2B teams running outreach and paid campaigns."],
            ["I already post on social media. What else does this help with?", "People looking to buy also check your website, Google listing, reviews and response speed. VisualCNS keeps those pieces consistent with what you post."],
          ].map(([question, answer]) => (
            <details key={question} className="border-b py-5">
              <summary className="cursor-pointer font-semibold">{question}</summary>
              <p className="mt-3 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </section>
        <HomeSections pricing={<HomePricing />} news={getBlogPosts()} />
        </main>
        <Footer />
      </div>
    </PwaRedirect>
  )
}
