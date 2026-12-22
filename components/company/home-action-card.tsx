import Link from "next/link"
import type { ReactNode } from "react"

/** One card on the dashboard home: a heading like "Complete 18 tasks", a View all action, then a few rows. */
export function HomeActionCard({ verb, action, children }: { verb: string; action: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card px-2.5 py-2">
      <div className="flex items-center gap-3 border-b border-border pb-1.5 text-sm">
        <h2 className="min-w-0 flex-1 font-medium">
          <span className="text-foreground">{verb}</span>
        </h2>
        {action}
      </div>
      <ul className="mt-0.5 divide-y divide-border/60">{children}</ul>
    </section>
  )
}

export const homeViewAllClass = "shrink-0 font-medium text-foreground hover:underline"

export function HomeViewAll({ href }: { href: string }) {
  return <Link href={href} className={homeViewAllClass}>View all</Link>
}

export function HomeActionRow({ href, title, detail, alert = false }: { href: string; title: string; detail?: string; alert?: boolean }) {
  return (
    <li>
      <Link href={href} scroll={false} className="flex flex-col rounded-md px-1 py-1 text-sm outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate font-medium text-foreground">{title}</span>
        {detail && <span className={`text-[length:var(--surface-section-label-size)] leading-[var(--surface-section-label-line-height)] ${alert ? "font-medium text-destructive" : "truncate text-muted-foreground"}`}>{detail}</span>}
      </Link>
    </li>
  )
}
