"use client"

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts"

import { ChevronRight, Globe, Mail, Megaphone, Share2, Star } from "lucide-react"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { Mood, Recommendation, RecommendationKind } from "@/lib/sentiment"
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

const TONES: Record<Mood, string> = { positive: "bg-primary/10 text-primary", mixed: "bg-muted text-foreground", negative: "bg-destructive/10 text-destructive" }

export function MoodLabel({ view }: { view: SentimentView }) {
  return <span className={cn("shrink-0 rounded-md px-2.5 py-1 text-sm font-medium", TONES[view.tone])}>{view.mood}</span>
}

const ICONS: Record<RecommendationKind, typeof Globe> = { website: Globe, ads: Megaphone, social: Share2, email: Mail, reviews: Star }

/** One line each. With `onPick`, a line opens the work. */
function Recommendations({ items, onPick }: { items: Recommendation[]; onPick?: (item: Recommendation) => void }) {
  return (
    <section className={cn(BOX, "pb-1")}>
      <h3 className="text-base font-semibold">Recommendations</h3>
      <ul className="mt-2 text-sm">
        {items.map((item) => {
          const Icon = ICONS[item.kind]
          const line = <>
            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1">{item.text}</span>
            <span className="shrink-0 text-right text-muted-foreground max-sm:max-w-[40%]">{item.reason}</span>
          </>
          return (
            <li key={item.kind} className="border-t">
              {onPick
                ? <button type="button" onClick={() => onPick(item)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-muted/50">{line}<ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></button>
                : <div className="flex items-center gap-3 py-2.5">{line}</div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The summary, its bar, the line chart and the boxes, then what to do next. On the Overview and in the export preview. */
export function SentimentVisual({ view, onPick }: { view: SentimentView; onPick?: (item: Recommendation) => void }) {
  return (
    <TooltipProvider>
      <div className="space-y-4">
        {(view.summary.length > 0 || view.basis) && <div className="space-y-2">
          {view.summary.map((paragraph) => <p key={paragraph} className="text-base! leading-relaxed">{paragraph}</p>)}
          {view.basis && <p className="text-sm text-muted-foreground">{view.basis}</p>}
        </div>}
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
          <div className={cn("grid gap-3", view.boxes.length > 1 && "sm:grid-cols-2")}>
            {view.boxes.map((box) => {
              const most = Math.max(1, ...box.rows.map((row) => row.size))
              return (
                <section key={box.title} className={BOX}>
                  <h3 className="text-sm font-semibold">{box.title}</h3>
                    <ul className="mt-2 space-y-2 text-sm">
                      {box.rows.map((row) => (
                        <li key={row.label} className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-3">
                          <span className="truncate" title={row.label}>{row.label}</span>
                          <span aria-hidden="true" className="h-2 rounded-full bg-muted"><span className="block h-full min-w-1 rounded-full" style={{ width: `${(row.size / most) * 100}%`, background: SENTIMENT_COLORS[box.sentiment] }} /></span>
                          <span className="text-right font-semibold tabular-nums">{row.value}</span>
                        </li>
                      ))}
                    </ul>
                </section>
              )
            })}
          </div>
        )}
        {view.recommendations.length > 0 && <Recommendations items={view.recommendations} onPick={onPick} />}
      </div>
    </TooltipProvider>
  )
}
