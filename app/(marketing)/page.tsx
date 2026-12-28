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
      {/* The home page is always dark, whatever the visitor's theme. */}
      <div className="dark min-h-screen bg-background text-foreground">
        <Header />
        <main>
        {/* Hero: the video fills the section behind a dark overlay, with the headline and calls to action on top. */}
        <section aria-labelledby="home-hero-heading" className="relative isolate flex min-h-[85svh] items-end overflow-hidden bg-black pb-16 pt-44 text-white md:min-h-[90svh] md:pb-24">
          <video
            className="absolute inset-0 -z-20 size-full object-cover"
            src="/herov2.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/60 to-black/45" aria-hidden="true" />
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 md:px-20">
            <h1
              id="home-hero-heading"
              className="home-rise home-rise-2 max-w-4xl text-[clamp(2.25rem,8vw,5.5rem)]"
            >
              <span className="sr-only">Be the next {HERO_WORDS[0]}</span>
              <span aria-hidden="true">Be the next</span>
              <HomeHeroRotator words={HERO_WORDS} className="text-primary" />
            </h1>
            <div className="home-rise home-rise-3 mt-4 max-w-lg">
              <p className="text-white/80">
                VisualCNS is a marketing automation platform for small businesses.
              </p>
              <EmailStartForm
                id="hero-email"
                className="mt-6 border-white/30 bg-white/10 backdrop-blur-sm"
                inputClassName="text-white placeholder:text-white/60"
              />
              <p className="mt-4 flex flex-wrap items-center gap-x-2 text-white/80">
                <span aria-hidden="true" className="text-emerald-400">★★★★<span className="inline-block bg-linear-to-r from-emerald-400 from-50% to-white/30 to-50% bg-clip-text text-transparent">★</span></span>
                <span>Excellent · 4.5 / 5</span>
                {userCount !== null && <span>· {userCount.toLocaleString("en-US")} {userCount === 1 ? "user" : "users"}</span>}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-10 md:mt-14">
          <HomeLogoCarousel />
        </div>

        <HomeDashboardPreview />

        {/* The premise, then the tenets it rests on. */}
        <section aria-labelledby="home-intro" className="mx-auto max-w-7xl px-4 py-24 text-center sm:px-8 md:px-20 md:py-36">
          <Image
            src="/gaia-social.png"
            alt="Gaia smiling and holding a phone with social media reactions"
            width={1024}
            height={1024}
            sizes="(min-width: 768px) 112px, 96px"
            className="mx-auto mb-5 size-24 rounded-lg object-cover md:size-28"
          />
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
