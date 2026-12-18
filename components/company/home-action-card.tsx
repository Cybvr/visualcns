import Link from "next/link"
import type { ReactNode } from "react"

/** One card on the dashboard home: a heading like "Complete 18 tasks", a View all action, then a few rows. */
export function HomeActionCard({ verb, rest, action, children }: { verb: string; rest?: string; action: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <h2 className="min-w-0 flex-1 text-base">
          <span className="font-semibold text-foreground">{verb}</span>
          {rest && <> <span className="text-muted-foreground">{rest}</span></>}
        </h2>
        {action}
      </div>
      <ul className="mt-2 divide-y divide-border/60">{children}</ul>
    </section>
  )
}

export const homeViewAllClass = "shrink-0 text-sm font-medium text-foreground hover:underline"

export function HomeViewAll({ href }: { href: string }) {
  return <Link href={href} className={homeViewAllClass}>View all</Link>
}

export function HomeActionRow({ href, title, detail, alert = false }: { href: string; title: string; detail?: string; alert?: boolean }) {
  return (
    <li>
      <Link href={href} scroll={false} className="flex flex-col gap-0.5 rounded-lg px-1 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate text-sm font-medium text-foreground">{title}</span>
        {detail && <span className={alert ? "text-xs font-medium text-destructive" : "truncate text-xs text-muted-foreground"}>{detail}</span>}
      </Link>
    </li>
  )
}
