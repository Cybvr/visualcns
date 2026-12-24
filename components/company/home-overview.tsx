"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"

const KEY_EVENTS_HELP = "https://support.google.com/analytics/answer/13128484"
// The dashboard sets one font on everything inside it, and one text size on every <p> and <a>.
// So the serif is marked important, and sized text here sits in a <div> or <span>.
// Headings are forced to medium weight, so their words sit in a <span> too.
// The "!" goes in front: cn() drops one of two font classes when it comes after.
const SERIF = "!font-serif !font-normal"
const PILL = "inline-flex h-11 items-center gap-1.5 rounded-full px-[18px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

const format = (value = 0) => new Intl.NumberFormat("en-US").format(value)

/** Today's date over the page's title. The date waits for the browser, whose day can differ from the server's. */
export function HomeHeading({ title = "Your website this month" }: { title?: string }) {
  const [today, setToday] = useState("")
  useEffect(() => {
    const now = new Date()
    const weekday = now.toLocaleDateString("en-GB", { weekday: "long" })
    setToday(`${weekday}, ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`)
  }, [])
  return (
    <div className="mb-5">
      <div className="min-h-5 text-xs leading-5 font-normal uppercase tracking-[0.18em] text-muted-foreground">{today}</div>
      <h2 className="mt-1 text-[32px] leading-10 text-foreground"><span className={SERIF}>{title}</span></h2>
    </div>
  )
}

/** The last 30 days: visitors large, page views under them, then key events. `values` is empty while it loads. */
export function HomeStats({ values, message, analyticsHref }: { values?: number[]; message?: string; analyticsHref: string }) {
  const [visitors = 0, pageViews = 0, keyEvents = 0] = values ?? []
  const shown = (text: string) => values ? text : "–"
  return (
    <>
      <section aria-label="Website visitors" aria-busy={!values && !message} className="rounded-2xl bg-[#020617] p-5 text-white">
        <div className="text-[13px] leading-5 font-normal text-white/75">Visitors, last 30 days</div>
        <div className={cn(SERIF, "mt-1 text-[72px] leading-[76px] lining-nums")}>{shown(format(visitors))}</div>
        <dl className="mt-4 grid grid-cols-2 border-t border-white/15 pt-4">
          <Figure label="Page views" value={shown(format(pageViews))} />
          <Figure label="Pages per visitor" value={shown(visitors ? (pageViews / visitors).toFixed(1) : "0")} />
        </dl>
        {message && <div role="status" className="mt-3 text-sm font-normal text-white/75">{message}</div>}
        <Link href={analyticsHref} className={cn(PILL, "mt-4 bg-white text-[#020617] hover:bg-white/90")}>
          <span className="text-sm">View analytics</span> <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      {values && (
        <section aria-labelledby="home-key-events" className="rounded-2xl bg-[#f3f2f0] p-5 dark:bg-white/[0.07]">
          <h3 id="home-key-events" className="text-2xl leading-8 text-foreground lining-nums">
            <span className={SERIF}>{format(keyEvents)} key {keyEvents === 1 ? "event" : "events"} so far</span>
          </h3>
          <div className="mt-2 text-sm leading-[21px] font-normal text-muted-foreground">
            {keyEvents ? "Sign-ups, contact clicks and other actions you track, in the last 30 days." : "Track sign-ups or contact clicks to see what visitors do."}
          </div>
          {!keyEvents && (
            <a href={KEY_EVENTS_HELP} target="_blank" rel="noreferrer" className={cn(PILL, "mt-2.5 bg-[#1a56db] text-white hover:bg-[#1a56db]/90")}>
              <span className="text-sm">Set up key events</span>
            </a>
          )}
        </section>
      )}
    </>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[13px] leading-5 font-normal text-white/75">{label}</dt>
      <dd className="text-[22px] leading-7 font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

/** Inbox and Tasks, side by side. */
export function HomeShortcuts({ children }: { children: ReactNode }) {
  return <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3">{children}</nav>
}

export function HomeShortcut({ href, label, description }: { href: string; label: string; description: string }) {
  return (
    <Link href={href} className="block rounded-2xl border border-border bg-card px-4 pt-3 pb-5 dark:bg-white/[0.07] outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex items-center gap-1 text-[15px] leading-6 font-semibold text-foreground">{label} <ArrowRight className="size-4" aria-hidden="true" /></span>
      <span className="block text-[13px] leading-5 font-normal text-muted-foreground">{description}</span>
    </Link>
  )
}
