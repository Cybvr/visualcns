"use client"

import Link from "next/link"
import { useState } from "react"
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Check,
  CheckCheck,
  PhoneIncoming,
  Star,
  ThumbsUp,
  Timer,
  TrendingUp,
} from "lucide-react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { BrandPattern } from "@/components/brand-pattern"
import { Button } from "@/components/ui/button"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

type OutcomePreset = {
  kind: string
  business: string
  initials: string
  period: string
  metrics: [
    { label: string; value: string; icon: "inquiries" },
    { label: string; value: string; icon: "reply" },
    { label: string; value: string; icon: "booked" },
    { label: string; value: string; icon: "cost" },
  ]
  review: {
    rating: string
    count: number
    author: string
    avatar: string
    timeAgo: string
    text: string
    helpfulCount: number
  }
  chat: {
    channel: string
    messages: Array<{
      from: "business" | "customer"
      text: string
      time: string
      confirmed?: boolean
    }>
  }
  chart: {
    title: string
    delta: string
    subtitle: string
    data: Array<{ date: string; jobs: number }>
  }
  pillars: [string, string, string]
}

const PRESETS: OutcomePreset[] = [
  {
    kind: "Home services",
    business: "Rivermoor HVAC",
    initials: "RH",
    period: "First 4 weeks",
    metrics: [
      { label: "Inquiries", value: "226", icon: "inquiries" },
      { label: "Avg. reply", value: "12 sec", icon: "reply" },
      { label: "Jobs booked", value: "87", icon: "booked" },
      { label: "Cost per booking", value: "€11.40", icon: "cost" },
    ],
    review: {
      rating: "4.9",
      count: 312,
      author: "Mark T.",
      avatar: "M",
      timeAgo: "2 weeks ago",
      text: "Super fast response! I messaged on WhatsApp and had a service scheduled the same day. The technician was professional and the whole process was so easy.",
      helpfulCount: 12,
    },
    chat: {
      channel: "WhatsApp",
      messages: [
        {
          from: "business",
          text: "Hi Mark! Thanks for reaching out to Rivermoor HVAC. Can we help you schedule a service for your system?",
          time: "10:24 AM",
        },
        {
          from: "customer",
          text: "Yes! Do you have availability this week?",
          time: "10:25 AM",
        },
        {
          from: "business",
          text: "We do! How does Thursday at 2:00 PM work for you?",
          time: "10:25 AM",
          confirmed: true,
        },
      ],
    },
    chart: {
      title: "Booked Jobs",
      delta: "+58%",
      subtitle: "vs. previous 28 days",
      data: [
        { date: "Dec 22", jobs: 31 },
        { date: "Dec 26", jobs: 39 },
        { date: "Dec 29", jobs: 48 },
        { date: "Jan 2", jobs: 59 },
        { date: "Jan 5", jobs: 67 },
        { date: "Jan 9", jobs: 83 },
        { date: "Jan 12", jobs: 98 },
      ],
    },
    pillars: [
      "Replied across WhatsApp, SMS & web in seconds",
      "Turned enquiries straight into scheduled jobs",
      "Followed up automatically for 5-star reviews",
    ],
  },
  {
    kind: "Salon & spa",
    business: "Crown & Coil Studio",
    initials: "CC",
    period: "First 4 weeks",
    metrics: [
      { label: "Inquiries", value: "184", icon: "inquiries" },
      { label: "Avg. reply", value: "14 sec", icon: "reply" },
      { label: "Bookings", value: "74", icon: "booked" },
      { label: "Cost per booking", value: "₦4,800", icon: "cost" },
    ],
    review: {
      rating: "4.9",
      count: 248,
      author: "Amaka O.",
      avatar: "A",
      timeAgo: "5 days ago",
      text: "Messaged on Instagram at 9 pm and got available slots right away. Zero back-and-forth and my appointment was confirmed in minutes.",
      helpfulCount: 19,
    },
    chat: {
      channel: "WhatsApp",
      messages: [
        {
          from: "business",
          text: "Hi Amaka! Thanks for messaging Crown & Coil. Looking to book knotless braids or a wash & style?",
          time: "6:12 PM",
        },
        {
          from: "customer",
          text: "Medium knotless braids this Saturday if possible.",
          time: "6:13 PM",
        },
        {
          from: "business",
          text: "Saturday at 10:30 AM with Tolu is open—shall I lock that in for you?",
          time: "6:13 PM",
          confirmed: true,
        },
      ],
    },
    chart: {
      title: "Booked Appointments",
      delta: "+46%",
      subtitle: "vs. previous 28 days",
      data: [
        { date: "Week 1", jobs: 28 },
        { date: "Week 2", jobs: 36 },
        { date: "Week 3", jobs: 49 },
        { date: "Week 4", jobs: 61 },
        { date: "Week 5", jobs: 74 },
      ],
    },
    pillars: [
      "Answered Instagram DMs and WhatsApp after hours",
      "Filled weekday gaps before they went empty",
      "Collected Google reviews right after each visit",
    ],
  },
  {
    kind: "Clinic & dental",
    business: "Harbor Dental Care",
    initials: "HD",
    period: "First 4 weeks",
    metrics: [
      { label: "Inquiries", value: "162", icon: "inquiries" },
      { label: "Avg. reply", value: "11 sec", icon: "reply" },
      { label: "Patients booked", value: "64", icon: "booked" },
      { label: "Cost per booking", value: "$14.20", icon: "cost" },
    ],
    review: {
      rating: "5.0",
      count: 194,
      author: "Daniel K.",
      avatar: "D",
      timeAgo: "1 week ago",
      text: "Booked a same-week checkup straight from chat without waiting on hold. Reminders came on time and the clinic team was ready when I arrived.",
      helpfulCount: 9,
    },
    chat: {
      channel: "WhatsApp",
      messages: [
        {
          from: "business",
          text: "Hi Daniel! Welcome to Harbor Dental Care. Would you like to book a checkup or hygiene visit?",
          time: "9:04 AM",
        },
        {
          from: "customer",
          text: "A checkup and cleaning—any morning slots this week?",
          time: "9:05 AM",
        },
        {
          from: "business",
          text: "We have Friday at 9:30 AM available. I can reserve it for you now.",
          time: "9:05 AM",
          confirmed: true,
        },
      ],
    },
    chart: {
      title: "Booked Visits",
      delta: "+52%",
      subtitle: "vs. previous 28 days",
      data: [
        { date: "Week 1", jobs: 22 },
        { date: "Week 2", jobs: 31 },
        { date: "Week 3", jobs: 44 },
        { date: "Week 4", jobs: 53 },
        { date: "Week 5", jobs: 64 },
      ],
    },
    pillars: [
      "Responded to patient messages before they called another clinic",
      "Confirmed checkups straight onto the front-desk calendar",
      "Built steady 5-star Google reviews after every visit",
    ],
  },
]

const chartConfig = {
  jobs: {
    label: "Booked",
    color: "var(--primary)",
  },
} satisfies ChartConfig

function GoogleGIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M21.8 12.23c0-.7-.06-1.4-.18-2.06H12v3.9h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.48Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10.2 10.2 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.28 13.74a6.12 6.12 0 0 1 0-3.48V7.62H2.87a10.2 10.2 0 0 0 0 8.76l3.41-2.64Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2A10.2 10.2 0 0 0 2.87 7.62l3.41 2.64C7.09 7.85 9.34 6.05 12 6.05Z"
        fill="#EA4335"
      />
    </svg>
  )
}

function MetricIcon({ kind }: { kind: "inquiries" | "reply" | "booked" | "cost" }) {
  const cls = "size-4 text-primary"
  if (kind === "inquiries") return <PhoneIncoming className={cls} aria-hidden="true" />
  if (kind === "reply") return <Timer className={cls} aria-hidden="true" />
  if (kind === "booked") return <CalendarCheck className={cls} aria-hidden="true" />
  return <BarChart3 className={cls} aria-hidden="true" />
}

function FiveStars({ size = "size-4" }: { size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400" aria-label="5 out of 5 stars">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`${size} fill-current`} aria-hidden="true" />
      ))}
    </span>
  )
}

/** Real-world outcome artifacts showing VisualCNS's closed growth loop: enquiries -> instant booking -> growth -> 5-star reviews. */
export function HomeOutcomeWidgets() {
  const [selected, setSelected] = useState(0)
  const [helpfulVotes, setHelpfulVotes] = useState<Record<number, boolean>>({})
  const preset = PRESETS[selected]
  const voted = Boolean(helpfulVotes[selected])
  const helpfulCount = preset.review.helpfulCount + (voted ? 1 : 0)

  return (
    <section
      id="outcomes"
      aria-labelledby="home-outcomes-heading"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-8 md:px-20 md:py-16"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 id="home-outcomes-heading">More leads, faster bookings, and 5-star reviews</h2>
          <p className="mt-3 text-muted-foreground">
            From first enquiry to confirmed slot to Google review—see the everyday proof your customers experience.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Business type">
          {PRESETS.map(({ kind }, i) => (
            <button
              key={kind}
              type="button"
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
              className="rounded-full border px-4 py-2 text-sm transition-colors hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary"
            >
              {kind}
            </button>
          ))}
        </div>
      </div>

      <div className="relative isolate mt-8 overflow-hidden rounded-3xl p-4 sm:p-6 md:p-8">
        <BrandPattern className="absolute inset-0 -z-10" />

        {/* 4-stat outcome strip */}
        <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <span className="text-sm font-semibold text-card-foreground">{preset.business}</span>
            <span className="rounded-full bg-primary/10 px-3 py-0.5 text-xs font-medium text-primary">
              {preset.period}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
            {preset.metrics.map((metric) => (
              <div key={metric.label} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10">
                  <MetricIcon kind={metric.icon} />
                </span>
                <div>
                  <dt className="text-xs text-muted-foreground">{metric.label}</dt>
                  <dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums text-card-foreground">
                    {metric.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        {/* 3 real-world artifact cards */}
        <div aria-live="polite" className="mt-4 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
          {/* Card 1: Google Reviews */}
          <article className="flex flex-col justify-between rounded-2xl border bg-white p-5 text-slate-900 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <GoogleGIcon className="size-5 shrink-0" />
                <span className="text-sm font-semibold text-slate-900">Google Reviews</span>
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <span className="text-3xl font-bold tracking-tight tabular-nums text-slate-900">
                  {preset.review.rating}
                </span>
                <FiveStars />
                <span className="text-sm tabular-nums text-slate-500">({preset.review.count})</span>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                    {preset.review.avatar}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{preset.review.author}</p>
                    <p className="text-xs text-slate-500">{preset.review.timeAgo}</p>
                  </div>
                </div>
                <div className="mt-2.5">
                  <FiveStars size="size-3.5" />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{preset.review.text}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                aria-pressed={voted}
                onClick={() => setHelpfulVotes((prev) => ({ ...prev, [selected]: !prev[selected] }))}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 aria-pressed:border-blue-200 aria-pressed:bg-blue-50 aria-pressed:text-blue-700"
              >
                <ThumbsUp className="size-3.5" aria-hidden="true" />
                Helpful ({helpfulCount})
              </button>
              <span className="text-xs text-slate-500">Auto-requested</span>
            </div>
          </article>

          {/* Card 2: WhatsApp Instant Booking Phone */}
          <article className="flex flex-col overflow-hidden rounded-[1.75rem] border-[3px] border-slate-900 bg-[#efeae2] text-slate-900 shadow-sm dark:border-slate-700">
            <div className="flex items-center justify-between gap-3 bg-[#075E54] px-4 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-semibold">
                  {preset.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">{preset.business}</p>
                  <p className="text-[11px] text-emerald-100">Online · {preset.chat.channel}</p>
                </div>
              </div>
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                <Check className="size-3.5 stroke-[2.5]" aria-hidden="true" />
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-center gap-2.5 p-4">
              {preset.chat.messages.map((msg, idx) => {
                const isCustomer = msg.from === "customer"
                return (
                  <div
                    key={`${preset.business}-${idx}`}
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug shadow-xs ${
                      isCustomer
                        ? "self-end rounded-br-sm bg-[#d9fdd3] text-slate-900"
                        : "self-start rounded-bl-sm bg-white text-slate-900"
                    }`}
                  >
                    <p>
                      {msg.text}
                      {msg.confirmed ? (
                        <span
                          aria-label="Confirmed"
                          className="ml-1.5 inline-flex size-4 items-center justify-center rounded bg-emerald-500 align-text-bottom text-white"
                        >
                          <Check className="size-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      ) : null}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                      <span>{msg.time}</span>
                      {isCustomer ? (
                        <CheckCheck className="size-3.5 text-[#53bdeb]" aria-hidden="true" />
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </article>

          {/* Card 3: Booked Jobs Growth Chart */}
          <article className="flex flex-col justify-between rounded-2xl border bg-white p-5 text-slate-900 shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <TrendingUp className="size-4 text-primary" aria-hidden="true" />
                <span>{preset.chart.title}</span>
              </div>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="text-4xl font-bold tracking-tight tabular-nums text-primary">
                  {preset.chart.delta}
                </span>
                <span className="text-sm text-slate-500">{preset.chart.subtitle}</span>
              </div>
            </div>

            <div className="mt-4 min-w-0">
              <ChartContainer config={chartConfig} className="h-[190px] w-full aspect-auto">
                <AreaChart
                  data={preset.chart.data}
                  margin={{ top: 10, right: 8, left: -24, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="homeOutcomeJobsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={4}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <ChartTooltip
                    cursor={{ stroke: "#cbd5e1", strokeWidth: 1 }}
                    content={<ChartTooltipContent indicator="dot" />}
                  />
                  <Area
                    type="monotone"
                    dataKey="jobs"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#homeOutcomeJobsFill)"
                    dot={{ r: 4, fill: "#f97316", stroke: "#ffffff", strokeWidth: 1.5 }}
                    activeDot={{ r: 5.5, fill: "#f97316", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ChartContainer>
            </div>
          </article>
        </div>

        {/* Bottom summary strip */}
        <div className="mt-4 flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <ul className="grid gap-2.5 sm:grid-cols-3 sm:gap-4">
            {preset.pillars.map((pillar) => (
              <li key={pillar} className="flex items-start gap-2 text-sm text-card-foreground">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
                <span>{pillar}</span>
              </li>
            ))}
          </ul>

          <Button asChild size="lg" className="shrink-0 rounded-full">
            <Link href="/gaia">
              Get started free <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
