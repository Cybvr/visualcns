"use client"

import type { FormEvent } from "react"

import { CampaignsMark, InboxMark, MarketingMark } from "@/components/brand/product-marks"

/** One made-up business, walked through every step a run takes. */
const EXAMPLE = {
  name: "Lagos Bloom",
  site: "lagosbloom.com",
  about: "Flowers for weddings, offices and events in Lagos.",
  keywords: ["Lagos wedding florist", "office flower delivery Lagos", "event flowers Lagos"],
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
    { mark: MarketingMark, name: "Tolu Adeyemi", company: "Golden Vows Weddings", role: "Wedding planner" },
    { mark: InboxMark, name: "Chidi Okafor", company: "Brightline Offices", role: "Office manager" },
    { mark: CampaignsMark, name: "Amaka Bello", company: "The Marina Hotel", role: "Hotel events lead" },
  ],
  email: {
    to: "Tolu Adeyemi",
    company: "Golden Vows Weddings",
    subject: "Flowers for your next Lagos wedding",
    body: [
      "Hi Tolu,",
      "Do you have any weddings coming up that still need flowers?",
      "We can put together a few options based on the venue, colour palette and budget.",
    ],
  },
  posts: [
    { scene: "vase", title: "Fresh flowers every Monday", text: "Give your lobby a fresh start each week. We deliver seasonal arrangements to offices across Lagos and collect last week’s vases when we arrive." },
    { scene: "bouquet", title: "Planning a wedding in Lagos?", text: "Send us your venue, wedding date and colour palette. We’ll suggest seasonal flowers for your bouquet and reception tables." },
  ],
  ads: [
    { scene: "bouquet", title: "Wedding flowers in Lagos", text: "From bridal bouquets to centrepieces, get flowers arranged and delivered for your big day.", cta: "Request a quote" },
    { scene: "vase", title: "Fresh flowers for your office", text: "Seasonal arrangements delivered to your Lagos office every Monday, with vase pickup included.", cta: "Ask about weekly delivery" },
  ],
} as const

const ink = "text-foreground"
const heading = `text-2xl font-bold leading-tight tracking-tight sm:text-3xl ${ink}`

type FormProps = { id: string; website: string; onWebsite: (value: string) => void; onStart: (event: FormEvent) => void; busy: boolean; problem?: string }

/** The website box: a label, the field and a Start button. */
function WebsiteForm({ id, website, onWebsite, onStart, busy, problem }: FormProps) {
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
          className="h-12 min-w-0 flex-1 rounded-md border border-foreground/20 bg-background px-4 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="submit"
          disabled={!website.trim() || busy}
          className="h-12 shrink-0 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-40"
        >
          Start
        </button>
      </div>
      {problem && <p role="alert" className="mt-2 text-destructive">{problem}</p>}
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
          <div key={index} className={`flex h-16 w-16 items-start justify-center rounded-md border border-primary/25 bg-card pt-2 ${tilt}`}>
            <Mark className="size-10 grayscale" />
          </div>
        ))}
      </div>
      <div className="relative -mt-6 rounded-lg border border-primary/20 bg-card p-3 shadow-sm">
        <div className="mb-3 flex gap-1.5 px-1">
          <span className="size-2.5 rounded-full bg-primary" />
          <span className="size-2.5 rounded-full bg-muted-foreground/40" />
          <span className="size-2.5 rounded-full bg-muted-foreground/40" />
        </div>
        <div className="rounded-md bg-primary/10 px-5 py-3 text-center text-xl font-bold tracking-tight text-foreground">{EXAMPLE.site}</div>
      </div>
    </div>
  )
}

/** One flower in the current text colour. The picture's class sets the colour of .flower-gap, the centre. */
function Flower({ x, y, size, petals = 6 }: { x: number; y: number; size: number; petals?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: petals }, (_, index) => (
        <ellipse key={index} cy={-size * 0.58} rx={size * 0.34} ry={size * 0.46} transform={`rotate(${(360 / petals) * index})`} fill="currentColor" fillOpacity={index % 2 ? 0.6 : 0.85} />
      ))}
      <circle r={size * 0.26} className="flower-gap" />
    </g>
  )
}

/** Stand-in for the business's own photo. Swap for an <img> once there is one. */
function FlowerPicture({ scene, className }: { scene: "vase" | "bouquet"; className: string }) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      {scene === "vase" ? (
        <>
          <rect y="168" width="320" height="32" fill="currentColor" fillOpacity="0.15" />
          <path d="M160 130 V70 M152 130 L118 84 M168 130 L204 82 M156 130 L136 52 M164 130 L186 46" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="3" />
          <Flower x={116} y={82} size={25} />
          <Flower x={206} y={80} size={25} />
          <Flower x={134} y={46} size={21} petals={8} />
          <Flower x={188} y={42} size={21} petals={8} />
          <Flower x={160} y={76} size={31} petals={8} />
          <path d="M136 118 H184 L178 136 Q192 152 182 178 H138 Q128 152 142 136 Z" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M160 190 L98 84 M160 190 L222 84 M160 190 L128 50 M160 190 L192 50" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="3" />
          <Flower x={100} y={84} size={26} petals={8} />
          <Flower x={220} y={84} size={26} petals={8} />
          <Flower x={128} y={46} size={24} />
          <Flower x={192} y={46} size={24} />
          <Flower x={160} y={80} size={35} petals={8} />
          <path d="M106 112 Q160 136 214 112 L174 200 H146 Z" fill="currentColor" />
          <rect x="138" y="157" width="44" height="5" className="flower-gap" />
        </>
      )}
    </svg>
  )
}

/**
 * Marketing Home before a run: paste a website, then one made-up business
 * walked through what a run finds and writes, then the box again.
 */
export function FeatureHero({ title, description, action, illustration }: { title: string; description: string; action: React.ReactNode; illustration?: React.ReactNode }) {
  return (
    <section className={`grid items-center gap-4 rounded-lg bg-primary/10 px-5 py-4 sm:px-8 sm:py-5 ${illustration ? "md:grid-cols-2" : ""}`}>
      <div>
        <h2 className={`text-2xl font-bold tracking-tight sm:text-3xl ${ink}`}>{title}</h2>
        <p className="mt-2 max-w-md text-muted-foreground">{description}</p>
        {action}
      </div>
      {illustration && <div className="hidden md:block">{illustration}</div>}
    </section>
  )
}

export function MarketingHero({ action }: { action: React.ReactNode }) {
  return (
    <FeatureHero
      title="Paste your website and let the marketing build itself."
      description="Drop a link in, and we read what you sell, size up who you’re up against, find the people to talk to and write your first emails, posts and ads."
      action={action}
      illustration={<HeroArt />}
    />
  )
}

export function MarketingIntro({ heroAction, ...props }: Omit<FormProps, "id"> & { heroAction?: React.ReactNode }) {
  const band = "rounded-lg px-5 py-10 sm:px-10 sm:py-14"
  return (
    <div className="flex w-full flex-col gap-4">
      {/* Paste a website */}
      <MarketingHero action={heroAction ?? <WebsiteForm id="marketing-website" {...props} />} />

      {/* The business and its rivals */}
      <section className={`${band} grid gap-8 border border-border bg-card md:grid-cols-2`}>
        <div>
          <h2 className={heading}>Say you start with {EXAMPLE.site}.</h2>
          <p className="mt-3 text-muted-foreground">{EXAMPLE.about}</p>
          <h3 className="mt-5 text-sm font-semibold">Example keywords</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {EXAMPLE.keywords.map((keyword) => (
              <li key={keyword} className="rounded-md bg-primary/10 px-2.5 py-1 text-sm">{keyword}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className={`border-b border-border pb-3 text-sm font-medium ${ink}`}>You&rsquo;re up against</p>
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
      <section className={`${band} bg-muted/50`}>
        <h2 className={`max-w-lg ${heading}`}>If you&rsquo;re selling flowers in Lagos, you&rsquo;re talking to</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {EXAMPLE.audiences.map(({ mark: Mark, who, why }) => (
            <li key={who} className="rounded-md border border-border bg-card p-5">
              <Mark className="size-10 grayscale" aria-hidden="true" />
              <h3 className={`mt-4 font-semibold ${ink}`}>{who}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{why}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Named people, each matched to one of the audiences above */}
      <section className={`${band} border border-border bg-card`}>
        <h2 className={`max-w-lg ${heading}`}>From there, it finds names you can actually start with</h2>
        <ul className="mt-8 border-t border-border">
          {EXAMPLE.people.map(({ mark: Mark, name, company, role }) => (
            <li key={name} className="flex items-center gap-4 border-b border-border py-5">
              <Mark className="size-10 shrink-0 grayscale" aria-hidden="true" />
              <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-6">
                <p className={`text-xl font-bold tracking-tight sm:text-2xl ${ink}`}>{name}</p>
                <p className="mt-1 text-sm text-muted-foreground sm:mt-0 sm:text-right">{role}, {company}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* The email, open and ready to send */}
      <section className={`${band} grid items-center gap-8 bg-primary text-primary-foreground md:grid-cols-[2fr_3fr] md:gap-10`}>
        <div>
          <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Then it writes to Tolu.</h2>
          <p className="mt-3 max-w-sm">The email is about weddings, because that&rsquo;s what Tolu plans. You read it, change what you like and send it.</p>
        </div>
        <article className="rounded-lg bg-card text-foreground shadow-lg">
          <dl className="px-5 pt-2 text-sm">
            <div className="flex gap-3 border-b border-border py-3">
              <dt className="w-14 shrink-0 text-muted-foreground">To</dt>
              <dd><span className="font-medium">{EXAMPLE.email.to}</span>, {EXAMPLE.email.company}</dd>
            </div>
            <div className="flex gap-3 border-b border-border py-3">
              <dt className="w-14 shrink-0 text-muted-foreground">Subject</dt>
              <dd className="font-semibold">{EXAMPLE.email.subject}</dd>
            </div>
          </dl>
          <div className="space-y-3 px-5 py-6">
            {EXAMPLE.email.body.map((line) => <p key={line}>{line}</p>)}
            <p>{EXAMPLE.name}</p>
          </div>
          {/* Part of the picture, so not a real button */}
          <div aria-hidden="true" className="flex items-center justify-between border-t border-border px-5 py-4">
            <span className="text-sm text-muted-foreground">Draft</span>
            <span className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">Send</span>
          </div>
        </article>
      </section>

      {/* The posts, as they would look in a feed */}
      <section className={`${band} bg-muted/50`}>
        <h2 className={`max-w-lg ${heading}`}>It gives you something to post</h2>
        <div className="mt-8 grid items-start gap-6 md:grid-cols-2">
          {EXAMPLE.posts.map((post) => (
            <article key={post.title} className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="flex items-center gap-3 px-4 py-3">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">LB</span>
                <p className={`flex-1 text-sm font-semibold ${ink}`}>{EXAMPLE.name}</p>
                <span className="text-sm text-muted-foreground">Draft</span>
              </div>
              <FlowerPicture scene={post.scene} className="aspect-[4/3] w-full bg-primary/10 text-primary [&_.flower-gap]:fill-card" />
              <div className="p-4">
                <h3 className={`font-semibold ${ink}`}>{post.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{post.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* The ads, picture beside the words with a button */}
      <section className={`${band} border border-border bg-card`}>
        <h2 className={`max-w-lg ${heading}`}>And it drafts your ads</h2>
        <div className="mt-8 grid gap-6">
          {EXAMPLE.ads.map((ad) => (
            <article key={ad.title} className="overflow-hidden rounded-lg border border-border bg-background sm:grid sm:grid-cols-[2fr_3fr]">
              <FlowerPicture scene={ad.scene} className="h-44 w-full bg-primary text-primary-foreground [&_.flower-gap]:fill-primary sm:h-full sm:min-h-56" />
              <div className="flex flex-col items-start justify-center p-5 sm:p-8">
                <p className="text-sm text-muted-foreground">Sponsored · {EXAMPLE.site}</p>
                <h3 className={`mt-2 text-xl font-bold tracking-tight sm:text-2xl ${ink}`}>{ad.title}</h3>
                <p className="mt-2 max-w-md text-muted-foreground">{ad.text}</p>
                {/* Part of the picture, so not a real button */}
                <span className="mt-5 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">{ad.cta}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* The box again */}
      <section className={`${band} bg-primary/10`}>
        <h2 className={`max-w-lg ${heading}`}>Paste your link below to make your first batch.</h2>
        <WebsiteForm id="marketing-website-again" {...props} />
      </section>
    </div>
  )
}
