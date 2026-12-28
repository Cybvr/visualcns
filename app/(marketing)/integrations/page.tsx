import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { BsMicrosoftTeams } from "react-icons/bs"
import { FaSlack } from "react-icons/fa"
import { SiGmail, SiGoogleanalytics, SiGooglecalendar, SiGoogledrive, SiMeta } from "react-icons/si"

import { ClaudeLogo, DeepSeekLogo, ExaLogo, FirecrawlLogo, GeminiLogo, MuseLogo, OpenAILogo, ParallelLogo } from "@/components/brand/integration-logos"
import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { SocialIcon } from "@/components/company/social-icon"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { SuggestForm } from "./suggest-form"
import "../home.css"

export const metadata: Metadata = publicPageMetadata({
  title: "Integrations",
  description: "The tools that connect with VisualCNS, from Google Analytics and Gmail to your social accounts and Meta Ads.",
  path: "/integrations",
})

type Integration = { name: string; description: string; logo: ReactNode; tag?: string }

const LOGO = "size-6"

/**
 * Everything on this page, by type. The untagged ones connect from Plugins in the dashboard
 * (components/company/plugins-view.tsx), and so do the web search ones on an Enterprise
 * plan. Slack and Teams connect from Pass.
 */
const GROUPS: { title: string; items: Integration[] }[] = [
  {
    title: "Ads",
    items: [{ name: "Meta Ads", description: "See what your Facebook and Instagram ads bring in", logo: <SiMeta className={`${LOGO} text-[#0866FF]`} /> }],
  },
  {
    title: "Web analytics",
    items: [{ name: "Google Analytics", description: "See who visits your website and where they come from", logo: <SiGoogleanalytics className={`${LOGO} text-[#E37400]`} /> }],
  },
  {
    title: "Social media",
    items: [
      { name: "Instagram", description: "Post and track your followers", logo: <SocialIcon platform="instagram" className={LOGO} /> },
      { name: "Facebook", description: "Post and see how your page is doing", logo: <SocialIcon platform="facebook" className={LOGO} /> },
      { name: "LinkedIn", description: "Post and see your page stats", logo: <SocialIcon platform="linkedin" className={LOGO} /> },
      // The tile is always white, so the X mark stays black in dark mode too.
      { name: "X", description: "Post and track your followers", logo: <SocialIcon platform="twitter" className={`${LOGO} dark:text-black`} /> },
    ],
  },
  {
    title: "Local and reviews",
    items: [{ name: "Google Business", description: "Manage your listing and reviews", logo: <GoogleBusinessLogo className={LOGO} /> }],
  },
  {
    title: "Productivity tools",
    items: [
      { name: "Gmail", description: "Send email from your own Gmail address", logo: <SiGmail className={`${LOGO} text-[#EA4335]`} /> },
      { name: "Google Drive", description: "Bring your files into Documents", logo: <SiGoogledrive className={`${LOGO} text-[#0F9D58]`} /> },
      { name: "Google Calendar", description: "See your upcoming events", logo: <SiGooglecalendar className={`${LOGO} text-[#4285F4]`} /> },
      { name: "Slack", description: "Get a message when a visitor signs in with Pass", logo: <FaSlack className={`${LOGO} text-[#611F69]`} />, tag: "Enterprise" },
      { name: "Microsoft Teams", description: "Get a message when a visitor signs in with Pass", logo: <BsMicrosoftTeams className={`${LOGO} text-[#5059C9]`} />, tag: "Enterprise" },
    ],
  },
  {
    title: "Web search",
    items: [
      { name: "Exa", description: "Connect Exa and VisualCNS so Gaia can find companies and people", logo: <ExaLogo className={LOGO} />, tag: "Enterprise" },
      { name: "Firecrawl", description: "Connect Firecrawl and VisualCNS so Gaia can read public websites", logo: <FirecrawlLogo className={LOGO} />, tag: "Enterprise" },
      { name: "Parallel", description: "Connect Parallel and VisualCNS so Gaia can do deep research", logo: <ParallelLogo className={LOGO} />, tag: "Enterprise" },
    ],
  },
  {
    title: "AI models",
    items: [
      { name: "OpenAI", description: "Use your own OpenAI account for your Gaia chats", logo: <OpenAILogo className={LOGO} /> },
      { name: "Claude", description: "Use your own Claude account for your Gaia chats", logo: <ClaudeLogo className={LOGO} /> },
      { name: "Gemini", description: "Use your own Gemini account for your Gaia chats", logo: <GeminiLogo className={LOGO} /> },
      { name: "DeepSeek", description: "Use your own DeepSeek account for your Gaia chats", logo: <DeepSeekLogo className={LOGO} /> },
      { name: "Muse", description: "Use your own Meta account for your Gaia chats", logo: <MuseLogo className={LOGO} /> },
    ],
  },
]

const ALL = GROUPS.flatMap((group) => group.items)
const FEATURED = ["Google Analytics", "Meta Ads", "Instagram"].flatMap((name) => ALL.filter((item) => item.name === name))

function LogoTile({ children }: { children: ReactNode }) {
  return <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-white" aria-hidden="true">{children}</span>
}

function IntegrationCard({ item }: { item: Integration }) {
  return (
    <li className="flex flex-col rounded-2xl border border-border p-6">
      <div className="flex items-start justify-between gap-3">
        <LogoTile>{item.logo}</LogoTile>
        {item.tag && <span className="rounded-full bg-muted px-3 py-1 type-caption text-muted-foreground">{item.tag}</span>}
      </div>
      <h4 className="mt-10 text-foreground">{item.name}</h4>
      <p className="mt-2 text-muted-foreground">{item.description}</p>
    </li>
  )
}

export default function IntegrationsPage() {
  const strip = (
    <span className="flex shrink-0 items-center">
      {ALL.map((item) => (
        <span key={item.name} className="flex items-center gap-3 px-5 text-muted-foreground"><LogoTile>{item.logo}</LogoTile>{item.name}</span>
      ))}
    </span>
  )

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <Header />

      <main className="pb-20 pt-32 md:pb-28 md:pt-40">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 md:px-20">
          <PageHeading title="VisualCNS connects with your marketing stack" subtitle="Use Gaia as it is, or connect the tools you already use." />
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link href="/pricing">See pricing</Link></Button>
          </div>
        </div>

        {/* Every name in the strip is listed again below, so it's hidden from screen readers. */}
        <div className="home-marquee mt-14 overflow-hidden border-y border-border py-5" aria-hidden="true">
          <div className="home-marquee-track">{strip}{strip}</div>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-8 md:px-20">
          <section aria-labelledby="featured" className="mt-16 md:mt-24">
            <h2 id="featured">Featured integrations</h2>
            <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {FEATURED.map((item) => (
                <li key={item.name} className="rounded-2xl bg-muted/60 p-6 md:p-8">
                  <LogoTile>{item.logo}</LogoTile>
                  <h3 className="mt-16 text-foreground">{item.name}</h3>
                  <p className="mt-2 text-muted-foreground">{item.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="discover" className="mt-20 md:mt-28">
            <h2 id="discover">All integrations</h2>
            <div className="mt-8 space-y-12 md:mt-10">
              {GROUPS.map((group) => (
                <div key={group.title} className="grid gap-5 border-t border-border pt-6 lg:grid-cols-[14rem_1fr] lg:gap-8">
                  <h3 className="text-foreground">{group.title}</h3>
                  <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {group.items.map((item) => <IntegrationCard key={item.name} item={item} />)}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-10 max-w-2xl text-muted-foreground">
              Gaia works without any of these AI or web search accounts. You can use your own OpenAI, Claude, Gemini, DeepSeek or Muse on every plan, and your own Exa, Firecrawl or Parallel on an <Link href="/enterprise#plans" className="text-foreground underline underline-offset-4">Enterprise plan</Link>. That company then bills you directly for what Gaia uses.
            </p>
          </section>

          <section aria-labelledby="suggest" className="mt-20 grid gap-8 rounded-3xl border border-border bg-card p-6 md:mt-28 md:grid-cols-2 md:p-12">
            <div>
              <h2 id="suggest">Suggest an integration</h2>
              <p className="mt-3 max-w-md text-muted-foreground">Tell us which tool you want to connect.</p>
            </div>
            <SuggestForm />
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
