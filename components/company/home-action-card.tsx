import Link from "next/link"
import type { ReactNode } from "react"

/** One card on the dashboard home: a heading like "Complete 18 tasks", a View all action, then a few rows. */
export function HomeActionCard({ verb, action, children }: { verb: string; action: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <h2 className="min-w-0 flex-1 text-[length:var(--surface-body-size)] leading-[var(--surface-body-line-height)]">
          <span className="text-foreground">{verb}</span>
        </h2>
        {action}
      </div>
      <ul className="mt-2 divide-y divide-border/60">{children}</ul>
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
      <Link href={href} scroll={false} className="flex flex-col gap-0.5 rounded-lg px-1 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate font-medium text-foreground">{title}</span>
        {detail && <span className={`text-[length:var(--surface-section-label-size)] leading-[var(--surface-section-label-line-height)] ${alert ? "font-medium text-destructive" : "truncate text-muted-foreground"}`}>{detail}</span>}
      </Link>
    </li>
  )
}
