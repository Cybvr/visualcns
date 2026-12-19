"use client"

import type { FormEvent } from "react"

import { CampaignsMark, InboxMark, MarketingMark } from "@/components/brand/product-marks"

/** One made-up business, walked through every step a run takes. */
const EXAMPLE = {
  site: "lagosbloom.com",
  about: "Flowers for weddings, offices and events in Lagos.",
  rivals: [
    { name: "Petal House", url: "petalhouse.ng" },
    { name: "Bouquet Lagos", url: "bouquetlagos.com" },
    { name: "Stem & Co", url: "stemandco.ng" },
  ],
  audiences: [
    { mark: MarketingMark, who: "A wedding planner", why: "who needs flowers that turn up on time" },
    { mark: InboxMark, who: "An office manager", why: "who wants the lobby fresh every Monday" },
    { mark: CampaignsMark, who: "A hotel events lead", why: "who books flowers for ten events a month" },
  ],
  people: [
    { name: "Tolu Adeyemi", company: "Golden Vows Weddings" },
    { name: "Chidi Okafor", company: "Brightline Offices" },
    { name: "Amaka Bello", company: "The Marina Hotel" },
  ],
  drafts: [
    { label: "emails", count: 12, colour: "#ff4fa8" },
    { label: "posts", count: 3, colour: "#ff7a1a" },
    { label: "ads", count: 3, colour: "#ffb21a" },
  ],
}

const ink = "text-[#0b1250] dark:text-foreground"
const heading = `text-2xl font-bold leading-tight tracking-tight sm:text-3xl ${ink}`

type FormProps = { id: string; website: string; onWebsite: (value: string) => void; onStart: (event: FormEvent) => void; busy: boolean }

/** The website box: a label, the field and a dark Start button. */
function WebsiteForm({ id, website, onWebsite, onStart, busy }: FormProps) {
  return (
    <form onSubmit={onStart} className="mt-6 w-full max-w-md">
      <label htmlFor={id} className="text-sm font-medium text-foreground">Your website</label>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          value={website}
          onChange={(event) => onWebsite(event.target.value)}
          inputMode="url"
          autoComplete="url"
          placeholder={EXAMPLE.site}
          className="h-12 min-w-0 flex-1 rounded-xl border border-foreground/20 bg-background px-4 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="submit"
          disabled={!website.trim() || busy}
          className="h-12 shrink-0 rounded-xl bg-foreground px-5 text-sm font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
        >
          Start
        </button>
      </div>
    </form>
  )
}

/** A browser window with the website in it, and an email, a post and an ad popping out of the top. */
function HeroArt() {
  const cards = [
    { mark: InboxMark, tilt: "-rotate-6 translate-y-3" },
    { mark: MarketingMark, tilt: "-translate-y-1" },
    { mark: CampaignsMark, tilt: "rotate-6 translate-y-3" },
  ]
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-sm">
      <div className="flex justify-center gap-3 px-8">
        {cards.map(({ mark: Mark, tilt }, index) => (
          <div key={index} className={`flex h-24 w-20 items-start justify-center rounded-2xl border-4 border-[#1830ff] bg-white pt-3 ${tilt}`}>
            <Mark className="size-10" />
          </div>
        ))}
      </div>
      <div className="relative -mt-6 rounded-3xl bg-[#1830ff] p-3 shadow-[0_20px_40px_-20px_rgba(24,48,255,0.6)]">
        <div className="mb-3 flex gap-1.5 px-1">
          <span className="size-2.5 rounded-full bg-[#ff4fa8]" />
          <span className="size-2.5 rounded-full bg-[#ffb21a]" />
          <span className="size-2.5 rounded-full bg-[#12c96a]" />
        </div>
        <div className="rounded-2xl bg-white px-5 py-6 text-center text-xl font-bold tracking-tight text-[#0b1250]">{EXAMPLE.site}</div>
      </div>
    </div>
  )
}

/**
 * Marketing Home before a run: paste a website, then one made-up business
 * walked through what a run finds and writes, then the box again.
 */
export function MarketingIntro(props: Omit<FormProps, "id">) {
  const band = "rounded-3xl px-5 py-10 sm:px-10 sm:py-14"
  return (
    <div className="flex w-full flex-col gap-4">
      {/* Paste a website */}
      <section className={`${band} grid items-center gap-10 bg-[#eaf0ff] dark:bg-muted md:grid-cols-2`}>
        <div>
          <h2 className={`text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl ${ink}`}>Paste your website and let the marketing build itself.</h2>
          <p className="mt-4 max-w-md text-muted-foreground">Drop a link in, and we read what you sell, size up who you&rsquo;re up against, find the people to talk to and write your first emails, posts and ads.</p>
          <WebsiteForm id="marketing-website" {...props} />
        </div>
        <HeroArt />
      </section>

      {/* The business and its rivals */}
      <section className={`${band} grid gap-8 border border-border bg-card md:grid-cols-2`}>
        <div>
          <h2 className={heading}>Say you start with {EXAMPLE.site}.</h2>
          <p className="mt-3 text-muted-foreground">{EXAMPLE.about}</p>
        </div>
        <div>
          <p className={`border-b-2 border-[#0b1250] pb-3 text-sm font-medium dark:border-foreground ${ink}`}>You&rsquo;re up against</p>
          <ul>
            {EXAMPLE.rivals.map((rival) => (
              <li key={rival.name} className="flex items-baseline justify-between gap-4 border-b border-border py-3.5">
                <span className={`font-semibold ${ink}`}>{rival.name}</span>
                <span className="text-sm text-muted-foreground">{rival.url}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Who to talk to */}
      <section className={`${band} bg-[#fff3d6] dark:bg-muted`}>
        <h2 className={`max-w-lg ${heading}`}>If you&rsquo;re selling flowers in Lagos, you&rsquo;re talking to</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {EXAMPLE.audiences.map(({ mark: Mark, who, why }) => (
            <li key={who} className="rounded-[1.75rem] border-[5px] border-[#ffb21a] bg-white p-5 dark:bg-card">
              <Mark className="size-10" aria-hidden="true" />
              <h3 className={`mt-4 font-semibold ${ink}`}>{who}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{why}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Named people */}
      <section className={`${band} border border-border bg-card`}>
        <h2 className={`max-w-lg ${heading}`}>From there, it finds names you can actually start with</h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {EXAMPLE.people.map((person) => (
            <li key={person.name} className="border-t-2 border-[#0b1250] pt-3 dark:border-foreground">
              <p className={`text-lg font-semibold ${ink}`}>{person.name}</p>
              <p className="text-sm text-muted-foreground">{person.company}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* The drafts waiting */}
      <section className={`${band} bg-[#1830ff] text-white`}>
        <h2 className="max-w-2xl text-2xl font-bold leading-tight tracking-tight sm:text-3xl">By the time you&rsquo;re ready to send, you&rsquo;ve got 12 emails, 3 posts and 3 ads waiting.</h2>
        <div className="mt-8 flex flex-wrap gap-x-10 gap-y-6">
          {EXAMPLE.drafts.map((draft) => (
            <div key={draft.label}>
              <div className="flex flex-wrap gap-1.5" aria-hidden="true">
                {Array.from({ length: draft.count }, (_, index) => (
                  <span key={index} className="h-8 w-7 rounded-b-md rounded-t-xl border-2 border-white/80" style={{ backgroundColor: draft.colour }} />
                ))}
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{draft.count} {draft.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The box again */}
      <section className={`${band} bg-[#ffe6f3] dark:bg-muted`}>
        <h2 className={`max-w-lg ${heading}`}>Paste your link below to make your first batch.</h2>
        <WebsiteForm id="marketing-website-again" {...props} />
        <p className="mt-6 text-xs text-muted-foreground">{EXAMPLE.site} and the names on this page are examples.</p>
      </section>
    </div>
  )
}
