"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { SENTIMENT_COLORS, type SentimentView } from "@/lib/sentiment-view"

const BOX = "min-w-0 rounded-lg border p-4"

function SentimentChart({ chart }: { chart: NonNullable<SentimentView["chart"]> }) {
  const { points, suffix } = chart
  const last = points.length - 1
  return (
    <figure className={BOX}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-semibold">{chart.title}</span>
        <span className="text-sm tabular-nums text-muted-foreground">{chart.note}</span>
      </figcaption>
      <div className="mt-2 h-36">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points.map((point, index) => ({ ...point, index }))} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--border)" />
            <XAxis dataKey="index" type="number" domain={[0, last]} ticks={[0, last]} interval={0} tickLine={false} axisLine={{ stroke: "var(--border)" }}
              tick={({ x, y, payload }: { x: number; y: number; payload: { value: number } }) => <text x={x} y={y + 14} textAnchor={payload.value === last ? "end" : "start"} fontSize={12} fill="var(--muted-foreground)">{points[payload.value]?.label}</text>} />
            <YAxis hide allowDecimals={false} domain={[0, (max: number) => Math.max(4, Math.ceil(max * 1.15))]} />
            <ChartTooltip labelFormatter={(index) => points[Number(index)]?.label ?? ""} formatter={(value) => [`${Number(value).toLocaleString()}${suffix}`, suffix ? "Positive" : "Visitors"]} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", fontSize: 13 }} />
            <Area type="linear" dataKey="value" stroke={SENTIMENT_COLORS.positive} strokeWidth={2} fill={SENTIMENT_COLORS.positive} fillOpacity={0.08} isAnimationActive={false} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

/** The mood, its bar, the line chart and the two boxes. On the Overview and in the export preview. */
export function SentimentVisual({ view }: { view: SentimentView }) {
  return (
    <TooltipProvider>
      <div className="space-y-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <div className="text-3xl font-semibold text-foreground">{view.mood}</div>
            {view.basis && <p className="text-sm text-muted-foreground">{view.basis}</p>}
          </div>
          {view.summary && <p className="mt-1 text-sm">{view.summary}</p>}
        </div>
        {view.bar.length > 0 && (
          <div className="space-y-2">
            <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded">
              {view.bar.map((part) => {
                const segment = <span key={part.sentiment} className="block min-w-1" style={{ flexGrow: part.size, flexBasis: 0, background: SENTIMENT_COLORS[part.sentiment] }} />
                return part.details.length ? (
                  <Tooltip key={part.sentiment}>
                    <TooltipTrigger asChild>{segment}</TooltipTrigger>
                    <TooltipContent className="max-w-72"><ul className="space-y-1">{part.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul></TooltipContent>
                  </Tooltip>
                ) : segment
              })}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {view.bar.map((part) => (
                <li key={part.sentiment} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: SENTIMENT_COLORS[part.sentiment] }} />
                  <span className="font-semibold tabular-nums">{part.value}</span>{part.label}
                </li>
              ))}
            </ul>
          </div>
        )}
        {view.chart && <SentimentChart chart={view.chart} />}
        {view.boxes.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {view.boxes.map((box) => {
              const most = Math.max(1, ...box.rows.map((row) => row.size))
              return (
                <section key={box.title} className={BOX}>
                  <h3 className="text-sm font-semibold">{box.title}</h3>
                  {box.rows.length ? (
                    <ul className="mt-2 space-y-2 text-sm">
                      {box.rows.map((row) => (
                        <li key={row.label} className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-3">
                          <span className="truncate" title={row.label}>{row.label}</span>
                          <span aria-hidden="true" className="h-2 rounded-full bg-muted"><span className="block h-full min-w-1 rounded-full" style={{ width: `${(row.size / most) * 100}%`, background: SENTIMENT_COLORS[box.sentiment] }} /></span>
                          <span className="text-right font-semibold tabular-nums">{row.value}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-muted-foreground">{box.none}</p>}
                </section>
              )
            })}
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}
