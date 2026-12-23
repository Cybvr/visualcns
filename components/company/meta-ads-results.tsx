"use client"

import { SiMeta } from "react-icons/si"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

export type MetaAdsNumbers = {
  currency: string
  spend: number
  impressions: number
  clicks: number
  conversions: number
  /** Days with ad activity. 0 means no ads ran. */
  days: number
  /** How many days back the numbers go. */
  period: number
  daily: { date: string; spend: number }[]
}

const CARD = "rounded-xl border bg-card"
const BLUE = "#3f51f5"

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })

/** Recent Meta ads results: what was spent, day by day, and what it brought in. */
export function MetaAdsResults({ numbers }: { numbers: MetaAdsNumbers }) {
  const money = (value: number) => numbers.currency
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: numbers.currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: value > 0 && value < 10 ? 2 : 0, minimumFractionDigits: value > 0 && value < 10 ? 2 : 0 }).format(value)
    : whole.format(value)
  const first = numbers.daily[0]?.date
  const last = numbers.daily[numbers.daily.length - 1]?.date
  const stats = [
    { label: "Times seen", value: whole.format(numbers.impressions) },
    { label: "Clicks", value: whole.format(numbers.clicks) },
    { label: "Cost per click", value: numbers.clicks ? money(numbers.spend / numbers.clicks) : "—" },
    { label: "Results", value: whole.format(numbers.conversions) },
  ]

  return (
    <section aria-label="Meta Ads" className="space-y-3">
      <div className={`${CARD} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground"><SiMeta className="size-5 text-[#0866FF]" aria-hidden="true" />Meta Ads</h2>
          <span className="rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground">Last {numbers.period} days</span>
        </div>
        <div className="mt-5 text-base text-muted-foreground">Spent</div>
        <div className="mt-1 text-5xl leading-none font-bold tracking-tight text-foreground tabular-nums">{money(numbers.spend)}</div>
        {numbers.days === 0 ? <div className="mt-3 text-sm text-muted-foreground">No ads ran in this time.</div> : <>
          {numbers.period > 30 && <div className="mt-3 text-sm text-muted-foreground">No ads ran in the last 30 days</div>}
          <div className="mt-6 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={numbers.daily} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap="15%">
                <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--border)" />
                <XAxis dataKey="date" ticks={first && last && first !== last ? [first, last] : first ? [first] : []} interval={0} tickLine={false} axisLine={{ stroke: "var(--border)" }}
                  tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => <text x={x} y={y + 14} textAnchor={payload.value === last && last !== first ? "end" : "start"} fontSize={13} fill="var(--muted-foreground)">{day(payload.value)}</text>} />
                <YAxis hide />
                <Tooltip cursor={{ fill: "var(--muted)" }} labelFormatter={(date) => day(String(date))} formatter={(value) => [money(Number(value)), "Spent"]} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", fontSize: 13 }} />
                <Bar dataKey="spend" fill={BLUE} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>}
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className={`${CARD} p-4 sm:p-5`}>
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-2 text-2xl leading-none font-bold text-foreground tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
