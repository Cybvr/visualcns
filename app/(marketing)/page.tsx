import { BusinessCheck, GaiaStories } from "@/components/home-gaia"
import Image from "next/image"

import { publicPageMetadata } from "@/lib/public-page-metadata"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PwaRedirect } from "@/components/pwa-redirect"
import { HomePricing } from "@/components/home-pricing"
import { HomeSections } from "@/components/home-sections"
import { HomeLogoCarousel } from "@/components/home-logo-carousel"
import { HomeTools } from "@/components/home-tools"
import { HomeStages } from "@/components/home-stages"
import { HomeApps } from "@/components/home-apps"
import { HomeDashboardPreview } from "@/components/home-dashboard-preview"
import { getBlogPosts } from "@/lib/blog"

import "./home.css"

export const metadata = publicPageMetadata({
  title: "VisualCNS | Meet Gaia, your marketing assistant",
  description: "See what customers find when they look you up. Meet Gaia and try writing a review reply, planning a post or making sense of your enquiries.",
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
                You run your business.
                <span className="block text-primary">Gaia brings people to it.</span>
              </h1>
              <p className="mt-4 max-w-lg text-muted-foreground">
                Gaia helps people find you online. She drafts replies to reviews, turns your photos into posts and shows you where new enquiries come from.
              </p>
              <BusinessCheck />
              <a className="mt-3 inline-block text-primary hover:underline" href="#try-gaia">Try a conversation with Gaia ↓</a>
            </div>
            <Image
              src="/gaia-marketing-phone.png"
              alt="Gaia holding a phone showing marketing charts"
              width={1122}
              height={1402}
              sizes="(min-width: 1024px) 378px, (min-width: 768px) 37vw, 144px"
              className="order-first h-auto w-36 max-h-[clamp(6rem,100svh-30rem,11rem)] justify-self-start object-contain object-left md:order-none md:w-full md:max-h-[min(24rem,72svh,100svh-7rem)]"
              priority
            />
          </div>
        </section>

        <div className="mt-4 md:mt-6">
          <HomeLogoCarousel />
        </div>

        <GaiaStories />
        <div className="mx-auto max-w-3xl px-5 text-center">
          <h2>Where did your next customer come from?</h2>
          <p className="mt-4 text-muted-foreground">Follow a bakery’s sample campaign from the first search to a new enquiry. See the work and the results together in VisualCNS.</p>
        </div>
        <HomeDashboardPreview />
        <HomeStages />
        <HomeTools />
        <HomeApps />
        <section className="mx-auto max-w-3xl px-5 py-16">
          <h2 className="mb-6">Questions you might have</h2>
          {[
            ["I already post photos. What else helps?", "Someone looking for a cake this Saturday also needs to know where you are, when you’re open and how to order. Start by checking what they see on Google Maps."],
            ["Do I need to know marketing?", "Tell Gaia what happened today in your own words. Try asking her to turn a photo of a new arrival into a short post."],
            ["Will the demo contact my customers?", "No. The examples use fictional businesses. Nothing here sends a message, publishes a reply or changes your opening hours."],
            ["Can I check my business for free?", "Yes. You can review your public listing without an account. Sign up when you’re ready to work with Gaia."],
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
