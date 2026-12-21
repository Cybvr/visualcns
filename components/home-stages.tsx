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
      <div role="tablist" aria-label="Stages" className="flex flex-wrap justify-center gap-1">
        {STAGES.map((stage) => {
          const selected = stage.key === active
          return (
            <button
              key={stage.key}
              type="button"
              role="tab"
              id={`stage-${stage.key}`}
              aria-selected={selected}
              aria-controls={`stage-panel-${stage.key}`}
              onClick={() => setActive(stage.key)}
              className={`rounded-[0.375rem] border px-4 py-2 text-base transition-colors ${
                selected ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {stage.title}
            </button>
          )
        })}
      </div>

      <div className="mt-8 flex gap-2 md:h-[30rem]">
        {STAGES.map((stage) => {
          const open = stage.key === active
          if (!open) {
            // Folded stage: a narrow tab with its name running down it. Desktop only; phones use the tabs above.
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActive(stage.key)}
                aria-label={`Show ${stage.title}`}
                className="hidden w-16 shrink-0 flex-col items-center gap-4 rounded-[0.5rem] bg-muted pt-6 text-sm uppercase tracking-[0.2em] text-primary transition-colors hover:bg-primary/10 md:flex"
              >
                <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                <span style={{ writingMode: "vertical-rl" }}>{stage.title}</span>
              </button>
            )
          }
          return (
            <div
              key={stage.key}
              id={`stage-panel-${stage.key}`}
              role="tabpanel"
              aria-labelledby={`stage-${stage.key}`}
              className="grid min-w-0 flex-1 grid-cols-1 gap-8 rounded-[0.5rem] bg-primary/10 p-6 md:grid-cols-2 md:p-10"
            >
              <div>
                <p className="flex items-center gap-2 text-sm uppercase tracking-[0.2em] text-primary">
                  <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                  {stage.title}
                </p>
                <h2 className="mt-6 tracking-[-0.03em] text-foreground">{stage.headline}</h2>
                <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">{stage.body}</p>
              </div>
              <div className="self-center rounded-[0.5rem] bg-card p-5" aria-hidden="true">
                <HomeDemo demo={stage.demo} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
