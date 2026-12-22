import Link from "next/link"
import type { ReactNode } from "react"

export function HomeActionCard({ verb, action, children }: { verb: string; action: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-3 text-sm">
        <h2 className="surface-caption min-w-0 flex-1">{verb}</h2>
        {action}
      </div>
      <ul className="mt-1">{children}</ul>
    </section>
  )
}

export const homeViewAllClass = "surface-caption shrink-0 hover:underline"

export function HomeViewAll({ href }: { href: string }) {
  return <Link href={href} className={homeViewAllClass}>View all</Link>
}

export function HomeActionRow({ href, title, detail, alert = false }: { href: string; title: string; detail?: string; alert?: boolean }) {
  return (
    <li>
      <Link href={href} scroll={false} className="inline-flex max-w-full flex-col py-1 text-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate font-medium text-foreground">{title}</span>
        {detail && <span className={`text-[length:var(--surface-section-label-size)] leading-[var(--surface-section-label-line-height)] ${alert ? "font-medium text-destructive" : "truncate text-muted-foreground"}`}>{detail}</span>}
      </Link>
    </li>
  )
}
