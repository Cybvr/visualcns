import { GaiaStories } from "@/components/home-gaia"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { publicPageMetadata } from "@/lib/public-page-metadata"

import { Button } from "@/components/ui/button"
import { BrandPattern } from "@/components/brand-pattern"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PwaRedirect } from "@/components/pwa-redirect"
import { HomePhotoCarousel } from "@/components/home-photo-carousel"
import { HomePricing } from "@/components/home-pricing"
import { HomeSections } from "@/components/home-sections"
import { HomeLogoCarousel } from "@/components/home-logo-carousel"
import { HomeStages } from "@/components/home-stages"
import { HomeApps } from "@/components/home-apps"
import { HomeDashboardPreview } from "@/components/home-dashboard-preview"
import { HomeOutcomeWidgets } from "@/components/home-outcome-widgets"
import { HomeProblems } from "@/components/home-problems"
import { getBlogPosts } from "@/lib/blog"

import "./home.css"

export const metadata = publicPageMetadata({
  title: "VisualCNS | Acquire customers, convert enquiries, and keep them coming back",
  description: "VisualCNS helps small businesses find customers, turn enquiries into sales, get more reviews, and bring customers back with AI.",
  path: "/",
})

export const revalidate = 3600

export default function HomePage() {
  return (
    <PwaRedirect>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main>
        <section aria-labelledby="home-hero-heading" className="relative isolate flex min-h-[85svh] items-end overflow-hidden bg-slate-900 text-white lg:min-h-[max(40rem,45vw)] lg:items-center">
          <div className="absolute inset-0 -z-10">
            <Image
              src="/images/home/hero-cafe.jpg"
              alt=""
              fill
              sizes="100vw"
              className="object-cover object-[80%_30%]"
              priority
            />
            <div className="absolute inset-0 bg-black/50 lg:hidden" />
          </div>
          <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-22 sm:px-8 md:px-20 lg:pb-12 lg:pt-24">
            <div className="@container min-w-0 max-w-lg lg:w-[45%]">
              <h1 id="home-hero-heading" className="home-rise home-rise-2 text-[min(10cqi,9svh,3.5rem)] tracking-tight text-white">
                Get more customers, close more enquiries, and keep them coming back.
              </h1>
              <p className="mt-4 max-w-lg text-white/85">
                VisualCNS uses AI to help small businesses plan campaigns, reply to enquiries, and follow up with customers, with every message and post ready for your approval.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <Button asChild size="lg" className="h-12 rounded-full px-6">
                  <Link href="/gaia">Get started free <ArrowRight aria-hidden="true" /></Link>
                </Button>
                <a href="#problems" className="text-sm font-medium text-white/90 underline-offset-4 hover:text-white hover:underline">
                  See how it works
                </a>
              </div>
            </div>
          </div>
        </section>
        <BrandPattern className="h-10 md:h-15" />

        <HomeProblems />
        <HomeOutcomeWidgets />
        <GaiaStories />
        <HomeStages />
        <div id="workspace-preview" className="mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-8 md:px-20">
          <h2>Everything stays in one place—ready for your final word</h2>
          <p className="mt-4 max-w-[45.5rem] text-muted-foreground">Leads, enquiries, customer follow-ups, posts, and weekly tasks live together inside VisualCNS. Gaia prepares the work; nothing goes out until you approve it.</p>
        </div>
        <HomeDashboardPreview />
        <HomeApps />
        <HomePhotoCarousel />
        <div className="mt-4 md:mt-6">
          <HomeLogoCarousel />
        </div>
        <HomeSections pricing={<HomePricing />} news={getBlogPosts().filter((post) => post.slug !== "get-paid-on-time")} />
        </main>
        {/* The closing band above already carries the pattern. */}
        <Footer pattern={false} />
      </div>
    </PwaRedirect>
  )
}
