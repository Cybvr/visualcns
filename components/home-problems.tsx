"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowDown, ArrowRight, Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useCarouselDrag } from "@/hooks/use-carousel-drag"

type Problem = {
  tag: string
  question: string
  summary: string
  points: string[]
  jumpLabel: string
  jumpHref: string
}

const PROBLEMS: Problem[] = [
  {
    tag: "Acquisition",
    question: "I need more customers.",
    summary:
      "Share your website or describe what you sell, and Gaia builds your marketing campaign.",
    points: [
      "Finds local prospects and their contact details.",
      "Analyses your website, competitors, keywords, and ads.",
      "Creates emails, social posts, SEO articles, and ads.",
      "Builds and edits your website or online store.",
    ],
    jumpLabel: "Try a sample campaign",
    jumpHref: "#campaign-story",
  },
  {
    tag: "Conversion",
    question: "I’m losing potential sales.",
    summary:
      "Gaia brings your enquiries together and drafts personal replies so you can respond faster.",
    points: [
      "Combines emails, DMs, comments, and mentions in one inbox.",
      "Drafts personalised replies for your approval.",
      "Identifies common questions and missing website information.",
      "Manages bookings, calendar appointments, and store orders.",
    ],
    jumpLabel: "See sample replies",
    jumpHref: "#try-gaia",
  },
  {
    tag: "Retention",
    question: "My customers aren’t coming back.",
    summary:
      "Gaia helps you stay in touch with customers through timely follow-ups and regular updates.",
    points: [
      "Updates customer records and flags duplicates.",
      "Drafts welcome emails and 30-day check-ins.",
      "Schedules social posts, Google updates, and newsletters.",
      "Sets reminders to follow up with customers and leads.",
    ],
    jumpLabel: "Explore your workspace",
    jumpHref: "#workspace-preview",
  },
  {
    tag: "Reviews",
    question: "I need more reviews.",
    summary:
      "VisualCNS makes it easier to collect Google reviews and respond to customer feedback.",
    points: [
      "Tracks your Google rating, reviews, and feedback.",
      "Creates review links and drafts review requests.",
      "Drafts thoughtful replies to reviews and complaints.",
      "Keeps your Google Business Profile up to date.",
    ],
    jumpLabel: "See a review example",
    jumpHref: "#try-gaia",
  },
  {
    tag: "Administration",
    question: "I spend too much time on admin.",
    summary:
      "Gaia helps you manage routine paperwork, payments, inventory, and everyday business tasks.",
    points: [
      "Summarises projects and drafts payment reminders.",
      "Updates product listings and plans stock reorders.",
      "Creates tasks, invoices, contracts, and documents on request.",
      "Handles visitor sign-ins and connects to your existing apps.",
    ],
    jumpLabel: "See connected apps",
    jumpHref: "#home-apps",
  },
]

export function HomeProblems() {
  const drag = useCarouselDrag()
  const [active, setActive] = useState(0)
  const problem = PROBLEMS[active]

  return (
    <section id="problems" aria-labelledby="home-problems-heading" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-16 pb-8 sm:px-8 md:px-20 md:pt-24 md:pb-10">
      <div className="max-w-2xl">
        <h2 id="home-problems-heading">Start with what’s slowing your business down</h2>
        <p className="mt-3 text-muted-foreground">
          VisualCNS helps you find more customers, turn enquiries into sales, and keep customers coming back.
        </p>
      </div>

      <div className="mt-8 grid items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
        <div
          {...drag}
          className="max-md:select-none max-md:cursor-grab max-md:active:cursor-grabbing flex gap-2 overflow-x-auto pb-2 md:flex-col md:pb-0"
          role="group"
          aria-label="Business problems VisualCNS solves"
        >
          {PROBLEMS.map(({ tag, question }, i) => (
            <button
              key={question}
              type="button"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              className="shrink-0 rounded-2xl border border-transparent px-4 py-3 text-left transition-colors hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary"
            >
              <span className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">{tag}</span>
              <span className="mt-0.5 block font-semibold">{question}</span>
            </button>
          ))}
        </div>

        <div aria-live="polite" className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {problem.tag}
          </span>
          <h3 className="mt-3 text-2xl tracking-tight text-card-foreground">{problem.question}</h3>
          <p className="mt-3 leading-relaxed text-muted-foreground">{problem.summary}</p>

          <ul className="mt-6 space-y-3 border-t border-border pt-6">
            {problem.points.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
                <span className="text-card-foreground">{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" className="rounded-full">
              <Link href="/gaia">
                Get started free <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <a
              href={problem.jumpHref}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              {problem.jumpLabel}
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
