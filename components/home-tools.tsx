"use client"

import { useRef, useState, type KeyboardEvent } from "react"
import { FileText, Globe, LayoutTemplate, MessageCircle, Mic, Shapes, ShoppingBag, Tag, TrendingUp, type LucideIcon } from "lucide-react"

import { HomeDemo, type Demo } from "@/components/home-demo"

/** The tools: pick one, read what it does, then see it at work. */
const TOOLS: { key: string; title: string; icon: LucideIcon; headline: string; body: string; demo: Demo }[] = [
  {
    key: "seo",
    title: "AEO/SEO",
    icon: Globe,
    headline: "Get found in Google and in AI answers",
    body: "Finds the searches and questions people ask before they buy, shows how strong your site is next to your competitors, and writes pages for the searches worth owning.",
    demo: {
      ask: "Find the searches our competitors win and we don't. Draft pages for the best ones.",
      reply: "Found 14 searches your competitors rank for and you don't. Drafted pages for the top 4, nothing live.",
      card: {
        title: "Pages",
        action: "Publish",
        rows: [
          { label: "/guides/best-bakery-in-lekki", meta: "Draft" },
          { label: "/guides/custom-birthday-cakes", meta: "Draft" },
          { label: "/guides/wedding-cake-prices", meta: "Draft" },
        ],
      },
    },
  },
  {
    key: "content",
    title: "Content",
    icon: FileText,
    headline: "Publish every week without writing every word",
    body: "Drafts articles, newsletters and emails in your voice from what it knows about your business and your audiences.",
    demo: {
      ask: "Draft this month's newsletter and two articles for small business owners.",
      reply: "Wrote a newsletter and two articles around what your audiences search for. Ready for you to check.",
      card: {
        title: "Drafts",
        action: "Review",
        rows: [
          { label: "December newsletter", meta: "Email" },
          { label: "How to price your first product", meta: "Article" },
          { label: "Five ways to get repeat customers", meta: "Article" },
        ],
      },
    },
  },
  {
    key: "social",
    title: "Social",
    icon: MessageCircle,
    headline: "A full calendar of posts, ready to schedule",
    body: "Plans posts with images for your channels and shows you what competitors are posting and running as ads.",
    demo: {
      ask: "Plan two weeks of posts with images.",
      reply: "Planned 10 posts with images, spread across two weeks. Nothing is scheduled until you say so.",
      card: {
        title: "Posts",
        action: "Schedule",
        rows: [
          { label: "Behind the scenes: Monday bake", meta: "Mon 9:00" },
          { label: "Customer of the week", meta: "Wed 12:00" },
          { label: "Weekend order reminder", meta: "Fri 16:00" },
        ],
      },
    },
  },
  {
    key: "growth",
    title: "Growth",
    icon: TrendingUp,
    headline: "Find the people who will pay you, and write to them",
    body: "Finds real companies in your best audiences, the right person to contact at each, and drafts an outreach email for every one.",
    demo: {
      ask: "Find 20 companies in our best audience and write to the decision makers.",
      reply: "Found 20 companies and a decision maker at 17 of them. An email is drafted for each, none sent.",
      card: {
        title: "Leads",
        action: "Send",
        rows: [
          { label: "Head of Operations, a logistics company", meta: "Email drafted" },
          { label: "Founder, a fashion brand", meta: "Email drafted" },
          { label: "Marketing Lead, a fintech", meta: "Email drafted" },
        ],
      },
    },
  },
  {
    key: "pr",
    title: "PR and Comms",
    icon: Mic,
    headline: "Tell your news so it gets picked up",
    body: "Turns your story into announcements, pitches and posts, and shows how competitors describe themselves so you stand apart.",
    demo: {
      ask: "Draft the announcement for our new store opening.",
      reply: "Drafted a press release, a pitch email and a LinkedIn post. All staged, nothing sent.",
      card: {
        title: "Drafts",
        action: "Review",
        rows: [
          { label: "Press release: new store opens in Lekki", meta: "Release" },
          { label: "Pitch to local business editors", meta: "Email" },
          { label: "Opening day announcement", meta: "Post" },
        ],
      },
    },
  },
  {
    key: "product",
    title: "Product Marketing",
    icon: Shapes,
    headline: "Launch with copy that sells the difference",
    body: "Compares your product against each competitor and writes launch emails, posts and ads for every audience.",
    demo: {
      ask: "Compare us to our top three competitors and write launch copy.",
      reply: "Found 4 points where you win. Wrote launch copy for each audience around them.",
      card: {
        title: "Launch",
        action: "Review",
        rows: [
          { label: "Comparison: you against 3 competitors", meta: "4 wins" },
          { label: "Launch email for each audience", meta: "3 drafts" },
          { label: "Launch ads with images", meta: "3 drafts" },
        ],
      },
    },
  },
  {
    key: "brand",
    title: "Brand",
    icon: Tag,
    headline: "Sound like yourself everywhere",
    body: "Works out the words that describe you and your market, and keeps every email, post and ad in one voice.",
    demo: {
      ask: "Check every draft this week sounds like us.",
      reply: "Checked 18 drafts. Rewrote 3 that drifted from your voice.",
      card: {
        title: "Voice",
        action: "Approve",
        rows: [
          { label: "Words that describe you", meta: "12" },
          { label: "Drafts in your voice", meta: "15" },
          { label: "Drafts rewritten", meta: "3" },
        ],
      },
    },
  },
  {
    key: "sites",
    title: "Sites",
    icon: LayoutTemplate,
    headline: "A website that builds itself and changes when you ask",
    body: "Describe your business and AI writes the pages and the words. Change anything in plain words and put it on your own domain.",
    demo: {
      ask: "Build us a site for our bakery with a page for wedding cakes.",
      reply: "Built 5 pages with the words written for you. Staged on a preview link, not live.",
      card: {
        title: "Pages",
        action: "Publish",
        rows: [
          { label: "/", meta: "Home" },
          { label: "/wedding-cakes", meta: "New" },
          { label: "/order", meta: "New" },
        ],
      },
    },
  },
  {
    key: "ecommerce",
    title: "eCommerce",
    icon: ShoppingBag,
    headline: "A store under your own name, with 0% fees",
    body: "Sell what you make from your own storefront. Card and bank-transfer checkout, with orders, customers and payouts in one place.",
    demo: {
      ask: "Add our birthday cakes to the store and turn on bank transfer.",
      reply: "Added 6 products and turned on bank transfer. The store goes live when you say so.",
      card: {
        title: "Products",
        action: "Go live",
        rows: [
          { label: "Classic birthday cake", meta: "Ready" },
          { label: "Number cake", meta: "Ready" },
          { label: "Cupcake box of 12", meta: "Ready" },
        ],
      },
    },
  },
]

export function HomeTools() {
  const [active, setActive] = useState(TOOLS[0].key)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const index = Math.max(0, TOOLS.findIndex((item) => item.key === active))
  const tool = TOOLS[index]
  const ToolIcon = tool.icon

  // Arrow keys, Home and End move between tabs.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = TOOLS.length - 1
    let next = -1
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1
    if (event.key === "Home") next = 0
    if (event.key === "End") next = last
    if (next < 0) return
    event.preventDefault()
    setActive(TOOLS[next].key)
    tabRefs.current[next]?.focus()
  }

  return (
    <section aria-label="Tools" className="mx-auto max-w-7xl px-4 py-8 sm:px-8 md:px-20 md:py-10">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div
          role="tablist"
          aria-label="Tools"
          onKeyDown={onKeyDown}
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-md border border-border bg-card p-2 [scrollbar-width:none] md:col-span-2 md:grid md:grid-cols-5 md:overflow-visible lg:grid-cols-9"
        >
          {TOOLS.map((item, i) => {
            const Icon = item.icon
            const selected = item.key === active
            return (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tool-${item.key}`}
                aria-selected={selected}
                aria-controls="tool-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(item.key)}
                className={`flex w-28 shrink-0 snap-start flex-col items-start gap-2.5 rounded-md p-3.5 text-left md:w-auto text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                  selected
                    ? "bg-foreground text-background"
                    : "bg-foreground/[0.06] text-foreground hover:-translate-y-0.5 hover:bg-foreground/[0.12]"
                }`}
              >
                <Icon className={`size-4 ${selected ? "text-primary" : ""}`} aria-hidden="true" />
                {item.title}
              </button>
            )
          })}
        </div>

        <div
          id="tool-panel"
          role="tabpanel"
          aria-labelledby={`tool-${tool.key}`}
          className="flex flex-col justify-between gap-8 rounded-md bg-primary p-6 text-primary-foreground md:min-h-[28rem] md:p-8"
        >
          <div className="grid size-14 place-items-center rounded-md bg-primary-foreground text-primary">
            <ToolIcon className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-balance text-4xl font-bold leading-none tracking-tighter md:text-5xl">{tool.headline}</h2>
            <p className="mt-4 max-w-md text-base leading-7 opacity-85">{tool.body}</p>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-md bg-muted p-6 md:p-8" aria-hidden="true">
          <HomeDemo key={tool.key} demo={tool.demo} />
        </div>
      </div>
    </section>
  )
}