import Link from "next/link"
import type { ReactNode } from "react"

export function HomeActionCard({ verb, action, children }: { verb: string; action: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <h2 className="surface-caption min-w-0 flex-1">{verb}</h2>
        {action}
      </div>
      <ul className="mt-1">{children}</ul>
    </section>
  )
}

export const homeViewAllClass = "surface-caption shrink-0 hover:underline"

export function HomeViewAll({ href }: { href: string }) {
  return <Link href={href} className={homeViewAllClass}>All</Link>
}
