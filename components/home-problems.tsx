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
      "You shouldn’t have to guess who to reach or spend evenings writing posts from scratch. Give VisualCNS your website—or describe what you sell—and Gaia builds the campaign for you.",
    points: [
      "Finds local businesses and decision-makers that match your best customers, with contacts included.",
      "Reviews your website alongside competitors, search keywords, and the ads they’re running.",
      "Drafts outreach emails, social posts, SEO articles, and ads with images and short video.",
      "Builds and edits your website or storefront on your own domain with AI.",
    ],
    jumpLabel: "Try a sample campaign below",
    jumpHref: "#campaign-story",
  },
  {
    tag: "Conversion",
    question: "I’m losing potential sales.",
    summary:
      "When enquiries arrive across email, Instagram, Facebook, and Google while you’re serving customers, slow or vague replies cost you the booking.",
    points: [
      "Brings emails, social DMs, comments, and mentions into one inbox instead of five apps.",
      "Prepares clear, personal reply drafts from Gaia so you can review and respond in seconds.",
      "Spots recurring customer questions—like missing prices or hours—so you can fix your site.",
      "Captures appointments in Bookings (synced to Google Calendar) and orders in your Storefront.",
    ],
    jumpLabel: "See daily reply examples",
    jumpHref: "#try-gaia",
  },
  {
    tag: "Retention",
    question: "My customers aren’t coming back.",
    summary:
      "Winning a first-time buyer takes real effort. Losing them simply because nobody followed up leaves steady repeat business on the table.",
    points: [
      "Keeps customer records tidy by filling in missing details and flagging likely duplicates.",
      "Drafts warm welcome notes for new customers and friendly 30-day check-in emails.",
      "Schedules social posts, Google Business updates, and monthly product newsletters.",
      "Sets private follow-up reminders so past buyers and warm leads don’t slip through.",
    ],
    jumpLabel: "See how your workspace keeps it together",
    jumpHref: "#workspace-preview",
  },
  {
    tag: "Reviews",
    question: "I need more reviews.",
    summary:
      "Happy customers rarely leave a review unless you make it effortless right after a great visit—and prospects check your Google rating before they ever call.",
    points: [
      "Connects your Google Business Profile to track your live rating, review count, and feedback.",
      "Gives you a one-click Google review link and drafts short, natural review requests.",
      "Surfaces new reviews in your inbox with calm, thoughtful reply drafts—even for complaints.",
      "Keeps your opening hours, phone, services, and description synced accurately on Google.",
    ],
    jumpLabel: "See the salon review example",
    jumpHref: "#try-gaia",
  },
  {
    tag: "Administration",
    question: "I’m spending too much time on administration.",
    summary:
      "Chasing unpaid invoices, fixing product listings, sorting spreadsheets, and copying notes between apps quietly eats the week.",
    points: [
      "Writes weekly summaries across your projects and invoices, plus polite payment request drafts.",
      "Drafts missing product descriptions, flags incomplete listings, and plans stock reorders.",
      "Creates tasks, projects, invoices, contracts, and documents when you ask in plain English.",
      "Runs front-desk visitor sign-in and connects directly to Gmail, Google Calendar, Drive, and Slack.",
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
          VisualCNS helps small businesses acquire customers, convert enquiries, and keep them coming back—with every draft ready for your approval.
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
