import Link from "next/link"

type AnalyticsStat = {
  label: string
  value: string
  detail?: string
  href?: string
}

export function AnalyticsStats({ label, stats }: { label: string; stats: AnalyticsStat[] }) {
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-border pb-3 sm:grid-cols-4">
      {stats.map(({ label, value, detail, href }) => (
        <div key={label} className="flex min-w-0 flex-col">
          <dt className="surface-body order-2">
            {href ? <Link href={href} className="hover:underline">{label}</Link> : label}
          </dt>
          <dd className="surface-title order-1 break-words tabular-nums">{value}</dd>
          {detail && <dd className="surface-caption order-3">{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}
