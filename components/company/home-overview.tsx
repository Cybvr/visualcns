"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { cn } from "@/lib/utils"

// The dashboard sets one font on everything inside it, and one text size on every <p> and <a>.
// So the serif is marked important, and sized text here sits in a <div> or <span>.
// Headings are forced to medium weight, so their words sit in a <span> too.
// The "!" goes in front: cn() drops one of two font classes when it comes after.
const SERIF = ""
const PILL = "inline-flex h-11 items-center gap-1.5 rounded-full px-[18px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

const format = (value = 0) => new Intl.NumberFormat("en-US").format(value)

/** Today's date over the page's title. The date waits for the browser, whose day can differ from the server's. */
export function HomeHeading({ title }: { title?: string }) {
  const { appUser, user } = useAuth()
  const firstName = (appUser?.displayName?.trim() || user?.displayName?.trim())?.split(/\s+/)[0]
  const [greeting, setGreeting] = useState("Hello")
  const [today, setToday] = useState("")
  useEffect(() => {
    const now = new Date()
    const hour = now.getHours()
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")
    const weekday = now.toLocaleDateString("en-GB", { weekday: "long" })
    setToday(`${weekday}, ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`)
  }, [])
  return (
    <div className="mb-5">
      <div className="min-h-5 surface-caption text-muted-foreground">{today}</div>
      <h2 className="mt-1 text-foreground"><span className={SERIF}>{title ?? (firstName ? `${greeting}, ${firstName}` : greeting)}</span></h2>
    </div>
  )
}

/** The last 30 days: visitors, page views and pages per visitor. `values` is empty while it loads. */
export function HomeStats({ values, message, analyticsHref }: { values?: number[]; message?: string; analyticsHref: string }) {
  const [visitors = 0, pageViews = 0] = values ?? []
  const shown = (text: string) => values ? text : "–"
  return (
    <section aria-label="Website visitors" aria-busy={!values && !message} className="rounded-2xl border border-border bg-accent p-5 text-accent-foreground">
      <div className="text-muted-foreground">Visitors, last 30 days</div>
      <div className={cn(SERIF, "mt-1 lining-nums")}>{shown(format(visitors))}</div>
      <dl className="mt-4 grid grid-cols-2 border-t border-border pt-4">
        <Figure label="Page views" value={shown(format(pageViews))} />
        <Figure label="Pages per visitor" value={shown(visitors ? (pageViews / visitors).toFixed(1) : "0")} />
      </dl>
      {message && <div role="status" className="mt-3 text-muted-foreground">{message}</div>}
      <Link href={analyticsHref} className={cn(PILL, "mt-4 bg-card text-card-foreground hover:bg-card/80")}>
        <span>View analytics</span> <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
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
      <span className="flex items-center gap-1 text-foreground">{label} <ArrowRight className="size-4" aria-hidden="true" /></span>
      <span className="block text-muted-foreground">{description}</span>
    </Link>
  )
}
