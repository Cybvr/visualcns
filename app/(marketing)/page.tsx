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
import { getBlogPosts } from "@/lib/blog"

import "./home.css"

export const metadata = publicPageMetadata({
  title: "VisualCNS | Meet Gaia, your AI marketing assistant",
  description: "Tell Gaia about your business and it prepares the work to help you win more customers.",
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
                Meet Gaia, your AI marketing assistant
              </h1>
              <p className="mt-4 max-w-lg text-white/85">
                Tell Gaia about your business and it prepares the work to help you win more customers.
              </p>
              <Button asChild size="lg" className="mt-5 h-12 rounded-full px-6">
                <Link href="/gaia">Get started with Gaia <ArrowRight aria-hidden="true" /></Link>
              </Button>
            </div>
          </div>
        </section>
        <BrandPattern className="h-10 md:h-15" />

        <div className="mt-4 md:mt-6">
          <HomeLogoCarousel />
        </div>

        <GaiaStories />
        <HomeStages />
        <div className="mx-auto max-w-7xl px-4 sm:px-8 md:px-20">
          <h2>One project for all your campaign work</h2>
          <p className="mt-4 max-w-[45.5rem] text-muted-foreground">Your research, competitor list, leads, emails, posts and ads stay together inside VisualCNS so you can review and edit them in one place.</p>
        </div>
        <HomeDashboardPreview />
        <HomeApps />
        <HomePhotoCarousel />
        <HomeSections pricing={<HomePricing />} news={getBlogPosts()} />
        </main>
        {/* The closing band above already carries the pattern. */}
        <Footer pattern={false} />
      </div>
    </PwaRedirect>
  )
}
