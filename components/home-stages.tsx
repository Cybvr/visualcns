"use client"

import { useState } from "react"

import { HomeDemo, type Demo } from "@/components/home-demo"

/** What a company sets out to do, in order. The open stage fills the row; the rest fold to a narrow tab. */
const STAGES: { key: string; title: string; headline: string; body: string; demo: Demo }[] = [
  {
    key: "explore",
    title: "Explore",
    headline: "Know your market before you spend",
    body: "Paste your website. Gaia researches your business, finds your competitors and defines the audiences most likely to buy from you.",
    demo: {
      reply: "Researching yourbakery.com, its competitors and who buys from them…",
      card: {
        title: "Audiences",
        action: "Approve",
        rows: [
          { label: "Event planners booking cakes in bulk", meta: "Audience 1" },
          { label: "Offices ordering for staff and clients", meta: "Audience 2" },
          { label: "Parents planning birthdays", meta: "Audience 3" },
        ],
      },
    },
  },
  {
    key: "measure",
    title: "Measure",
    headline: "See exactly where you stand",
    body: "How strong your site is in Google next to each competitor, the searches they win that you don't, and the ads they are running right now.",
    demo: {
      reply: "Comparing your site with 3 competitors in Google and checking the ads they run…",
      card: {
        title: "Site strength",
        action: "Details",
        rows: [
          { label: "yourbakery.com", meta: "28 / 100" },
          { label: "Competitor A", meta: "41 / 100" },
          { label: "Competitor B", meta: "35 / 100" },
        ],
      },
    },
  },
  {
    key: "act",
    title: "Act",
    headline: "Get the work done, not a to-do list",
    body: "Leads with the right person to contact, outreach emails, pages, articles and posts, all drafted and waiting for you to check.",
    demo: {
      reply: "Drafting emails for 17 leads and 10 posts for the next two weeks…",
      card: {
        title: "Drafts",
        action: "Send",
        rows: [
          { label: "Email to Head of Operations, a logistics company", meta: "Email" },
          { label: "Page: wedding cake prices", meta: "Page" },
          { label: "Post: customer of the week", meta: "Post" },
        ],
      },
    },
  },
  {
    key: "advertise",
    title: "Advertise",
    headline: "Reach buyers where they already are",
    body: "Ads with copy, images and video for each audience, aimed by job title and sending people to your site or store.",
    demo: {
      reply: "Building an ad campaign for each audience from what Explore and Measure found…",
      card: {
        title: "Ads",
        action: "Launch",
        rows: [
          { label: "Event planners: order 50 cakes, one invoice", meta: "Image" },
          { label: "Offices: Friday treats, delivered", meta: "Video" },
          { label: "Parents: birthday cakes in 48 hours", meta: "Image" },
        ],
      },
    },
  },
]

export function HomeStages() {
  const [active, setActive] = useState(STAGES[0].key)

  return (
    <section aria-label="Explore, measure, act, advertise" className="mx-auto max-w-7xl px-4 py-8 sm:px-8 md:px-20 md:py-10">
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:h-[30rem] md:gap-2 md:overflow-visible md:px-0">
        {/*
          Every stage stays mounted so the row can animate: the open one grows to
          fill the space while the others shrink to a narrow tab, and the open
          one's content fades in once it has room. Phones swipe through the stages,
          each open, with the next one peeking in.
        */}
        {STAGES.map((stage) => {
          const open = stage.key === active
          return (
            <div
              key={stage.key}
              className={`relative w-[85%] min-w-0 shrink-0 snap-start overflow-hidden md:w-auto rounded-md transition-[flex-grow,flex-basis,background-color] duration-500 ease-out motion-reduce:transition-none ${
                open ? "bg-primary/10 md:flex-[1_1_0%]" : "bg-primary/10 md:flex-[0_0_4rem] md:bg-muted md:hover:bg-primary/10"
              }`}
            >
              {/* Folded: the stage name running down a narrow tab. */}
              <button
                type="button"
                tabIndex={open ? -1 : 0}
                onClick={() => setActive(stage.key)}
                aria-label={`Show ${stage.title}`}
                className={`absolute inset-y-0 left-0 hidden w-16 md:flex flex-col items-center gap-4 pt-6 text-sm uppercase tracking-[0.2em] text-primary transition-opacity duration-300 ${
                  open ? "pointer-events-none opacity-0" : "opacity-100 delay-200"
                }`}
              >
                <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                <span style={{ writingMode: "vertical-rl" }}>{stage.title}</span>
              </button>

              {/* Open: the stage in full. */}
              <div
                className={`grid h-full grid-cols-1 gap-8 p-6 max-md:grid-rows-[1fr_auto] transition-opacity duration-300 md:grid-cols-2 md:p-10 ${
                  open ? "opacity-100 delay-300" : "md:pointer-events-none md:invisible md:opacity-0"
                }`}
              >
                <div>
                  <p className="flex items-center gap-2 text-sm uppercase tracking-[0.2em] text-primary">
                    <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                    {stage.title}
                  </p>
                  <h2 className="mt-6 tracking-[-0.03em] text-foreground">{stage.headline}</h2>
                  <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">{stage.body}</p>
                </div>
                <div className="self-center rounded-md bg-card p-5" aria-hidden="true">
                  <HomeDemo demo={stage.demo} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
