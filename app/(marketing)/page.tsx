import { Compass, Gauge, Megaphone, Zap, type LucideIcon } from "lucide-react"
import Image from "next/image"

import { adminServices } from "@/lib/firebase-admin"
import { publicPageMetadata } from "@/lib/public-page-metadata"

import { EmailStartForm } from "@/components/email-start-form"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PwaRedirect } from "@/components/pwa-redirect"
import { HomePricing } from "@/components/home-pricing"
import { HomeSections } from "@/components/home-sections"
import { HomeLogoCarousel } from "@/components/home-logo-carousel"
import { HomeHeroRotator } from "@/components/home-hero-rotator"
import { HomeApps } from "@/components/home-apps"
import { HomeModels } from "@/components/home-models"
import { HomeStages } from "@/components/home-stages"
import { HomeDashboardPreview } from "@/components/home-dashboard-preview"
import { HomeTools } from "@/components/home-tools"
import { getBlogPosts } from "@/lib/blog"

import "./home.css"

export const metadata = publicPageMetadata({
  title: "VisualCNS is a marketing automation platform for small businesses.",
  description: "VisualCNS is a marketing automation platform for small businesses.",
  path: "/",
})

/** The four tenets, in order, shown under the premise. */
const TENETS: { name: string; icon: LucideIcon }[] = [
  { name: "Explore", icon: Compass },
  { name: "Measure", icon: Gauge },
  { name: "Act", icon: Zap },
  { name: "Advertise", icon: Megaphone },
]

/** Rotating end of the hero headline: "Be the next …". */
const HERO_WORDS = [
  "store they line up for",
  "household name",
  "category creator",
  "breakout star",
  "solo-preneur",
  "global empire",
  "big thing",
]

/*
 * The home page tells one story, top to bottom: the ambition (hero), the tools
 * and what each does, the four stages they move you through (explore, measure,
 * act, advertise), the AI models you can pick, the apps you can connect, proof it works, the plans, one ask.
 */
export const revalidate = 3600

async function getUserCount() {
  try {
    // Match the admin users list without reading individual profiles.
    const { db } = adminServices()
    const snapshot = await db.collection("users").where("role", ">", "").count().get()
    return snapshot.data().count
  } catch {
    console.warn("Homepage user count unavailable")
    return null
  }
}

export default async function HomePage() {
  const userCount = await getUserCount()
  return (
    <PwaRedirect>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main>
        <section aria-labelledby="home-hero-heading" className="relative isolate overflow-hidden bg-background pb-4 pt-22 text-foreground md:pt-24">
          <div className="mx-auto grid w-full max-w-5xl items-center gap-2 md:gap-4 px-4 sm:px-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="@container min-w-0">
              <h1
                id="home-hero-heading"
                className="home-rise home-rise-2 text-[min(9cqi,10svh,4.5rem)]"
              >
                <span className="sr-only">Be the next {HERO_WORDS[0]}</span>
                <span aria-hidden="true">Be the next</span>
                <HomeHeroRotator words={HERO_WORDS} className="text-primary" />
              </h1>
              <div className="home-rise home-rise-3 mt-4 max-w-lg">
                <p className="text-muted-foreground">
                  VisualCNS helps small businesses get discovered, build trust and reach more customers, with their website, online presence and marketing working together.
                </p>
                <EmailStartForm
                  id="hero-email"
                  className="mt-6"
                />
                <p className="mt-4 flex flex-wrap items-center gap-x-2 text-muted-foreground">
                  <span aria-hidden="true" className="text-emerald-400">★★★★<span className="inline-block bg-linear-to-r from-emerald-400 from-50% to-white/30 to-50% bg-clip-text text-transparent">★</span></span>
                  <span>Excellent · 4.5 / 5</span>
                  {userCount !== null && <span>· {userCount.toLocaleString("en-US")} {userCount === 1 ? "user" : "users"}</span>}
                </p>
              </div>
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

        <HomeDashboardPreview />

        {/* The premise, then the tenets it rests on. */}
        <section aria-labelledby="home-intro" className="mx-auto max-w-7xl px-4 py-24 text-center sm:px-8 md:px-20 md:py-36">
          <h2 id="home-intro" className="mx-auto max-w-4xl text-foreground">
            Be the brand
            <br />
            <span className="text-primary">customers find first.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            VisualCNS learns what your customers are looking for, measures where your brand shows up, creates the content that brings them to you, and advertises where you can&apos;t win yet.
          </p>
          <ul className="mt-10 grid grid-cols-4 gap-x-1 sm:flex sm:justify-center sm:gap-x-10">
            {TENETS.map(({ name, icon: Icon }) => (
              <li key={name} className="flex min-w-0 flex-col items-center gap-2 sm:w-20">
                <span className="flex size-14 items-center justify-center rounded-full border border-border bg-card shadow-sm">
                  <Icon className="size-6 text-primary" aria-hidden="true" />
                </span>
                <span className="text-muted-foreground">{name}</span>
              </li>
            ))}
          </ul>
        </section>

        <HomeTools />

        <HomeStages />

        <HomeModels />

        <HomeApps />

        <HomeSections pricing={<HomePricing />} news={getBlogPosts()} />
        </main>
        <Footer />
      </div>
    </PwaRedirect>
  )
}
