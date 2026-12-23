"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { LoaderCircle } from "lucide-react"
import { toast } from "sonner"

import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { countTotal, MIN_SENTIMENT_ITEMS, moodLabel, MOODS, sentimentScore, sentimentShares, SENTIMENT_DAYS, SENTIMENT_TOPICS, SENTIMENTS, SIGNAL_SOURCES, type Sentiment, type SentimentCounts, type SentimentReport, type TopicCount } from "@/lib/sentiment"
import { platformLabel, type InboxItem, type InboxKind } from "@/lib/social"
import { useSocialRequest } from "@/lib/social-client"

const NAMES: Record<Sentiment, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative" }
const FILLS: Record<Sentiment, string> = { positive: "bg-chart-1", neutral: "bg-muted-foreground/40", negative: "bg-destructive" }
const SOURCES: Record<InboxKind, string> = { review: "Reviews", comment: "Comments", message: "Messages", mention: "Mentions" }
const KINDS: Record<InboxKind, string> = { review: "review", comment: "comment", message: "message", mention: "mention" }

const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}`
const plural = (count: number, one: string) => `${count.toLocaleString()} ${one}${count === 1 ? "" : "s"}`

const CARD = "rounded-xl border bg-card p-5"

function MoodBar({ counts }: { counts: SentimentCounts }) {
  const shares = sentimentShares(counts)
  return (
    <div role="img" aria-label={SENTIMENTS.map((key) => `${shares[key]}% ${key}`).join(", ")} className="flex h-3.5 min-w-0 flex-1 gap-0.5 overflow-hidden rounded">
      {SENTIMENTS.filter((key) => counts[key] > 0).map((key) => (
        <Tooltip key={key}>
          <TooltipTrigger asChild><span className={cn("block min-w-1 hover:opacity-80", FILLS[key])} style={{ flexGrow: counts[key], flexBasis: 0 }} /></TooltipTrigger>
          <TooltipContent>{NAMES[key]}: {counts[key].toLocaleString()} ({shares[key]}%)</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function Legend({ shares }: { shares?: SentimentCounts }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {SENTIMENTS.map((key) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn("size-2.5 rounded-[3px]", FILLS[key])} />
          {shares && <span className="font-semibold tabular-nums">{shares[key]}%</span>}
          <span className={shares ? undefined : "text-muted-foreground"}>{shares ? key : NAMES[key]}</span>
        </li>
      ))}
    </ul>
  )
}

function Topics({ title, rows, side, none }: { title: string; rows: TopicCount[]; side: "liked" | "disliked"; none: string }) {
  return (
    <div>
      <h2 className="pb-2 text-sm font-semibold">{title}</h2>
      {rows.length ? (
        <ul className="text-sm">
          {rows.map(({ topic, count }) => (
            <li key={topic} className="flex justify-between gap-3 border-t py-2">
              <span>{SENTIMENT_TOPICS[topic][side]}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{plural(count, "time")}</span>
            </li>
          ))}
        </ul>
      ) : <p className="border-t py-2 text-sm text-muted-foreground">{none}</p>}
    </div>
  )
}

function ReplyRow({ item, sentiment, onLabel, onReply }: { item: InboxItem; sentiment: Sentiment; onLabel: (value: Sentiment) => Promise<void>; onReply: (text: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState("")
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try { await action() } catch (error) { toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.") } finally { setBusy(false) }
  }

  return (
    <li className="space-y-3 border-t py-4 last:pb-0">
      <div>
        <p className="line-clamp-4 break-words text-sm">“{item.text}”</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {item.authorName}, {platformLabel(item.platform)} {KINDS[item.kind]}{item.rating ? `, ${plural(item.rating, "star")}` : ""}, {formatDistanceToNow(item.at, { addSuffix: true })}
        </p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Select value={sentiment} disabled={busy} onValueChange={(value) => void run(() => onLabel(value as Sentiment))}>
          <SelectTrigger aria-label="Change label"><SelectValue /></SelectTrigger>
          <SelectContent>{SENTIMENTS.map((key) => <SelectItem key={key} value={key}>{NAMES[key]}</SelectItem>)}</SelectContent>
        </Select>
        {!open && <Button type="button" onClick={() => setOpen(true)}>Reply</Button>}
      </div>
      {open && (
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run(() => onReply(reply.trim())) }}>
          <Textarea autoFocus aria-label={`Reply to ${item.authorName}`} placeholder="Write a reply" value={reply} onChange={(event) => setReply(event.target.value)} disabled={busy} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || !reply.trim()}>{busy ? "Sending" : "Send reply"}</Button>
          </div>
        </form>
      )}
    </li>
  )
}

/** Stands in until the first reading arrives, so the page is never blank. Everything is read at once, so no line finishes early. */
function ReadingTrace() {
  return (
    <section role="status" aria-label="Working out how people feel about you" className={CARD}>
      <h2 className="text-base font-semibold">How people feel about you</h2>
      <Trace className="mt-3">
        {["Reading website visits", "Reading social numbers", "Reading Google Business", "Reading ad results", "Reading comments, messages and reviews"].map((step) => (
          <TraceLine key={step} status="running">
            <TraceIcon><LoaderCircle className="animate-spin motion-reduce:animate-none" /></TraceIcon>
            <TraceTitle>{step}</TraceTitle>
          </TraceLine>
        ))}
        <TraceLine status="pending"><TraceIcon /><TraceTitle>Piecing it together</TraceTitle></TraceLine>
      </Trace>
    </section>
  )
}

/** How people feel about the company, pieced together from its website, social, business and ad numbers and what people write. */
export function SentimentOverview({ companyId, onConnect }: { companyId: string; onConnect: () => void }) {
  const request = useSocialRequest()
  const [days, setDays] = useState("30")
  const [report, setReport] = useState<SentimentReport | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const version = useRef(0)

  const load = useCallback(async () => {
    const current = ++version.current
    setLoading(true); setError("")
    try {
      const result = await request<SentimentReport>(`sentiment?companyId=${encodeURIComponent(companyId)}&days=${days}`)
      if (current === version.current) setReport(result)
    } catch (caught) {
      if (current === version.current) { setReport(null); setError(caught instanceof Error ? caught.message : "Couldn't load this.") }
    } finally {
      if (current === version.current) setLoading(false)
    }
  }, [request, companyId, days])
  useEffect(() => {
    void load()
    return () => { version.current += 1 }
  }, [load])

  if (error) return <div role="alert" className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{error} <button type="button" className="ml-2 underline" onClick={() => void load()}>Try again</button></div>
  if (!report) return <ReadingTrace />
  if (!report.connected) return <PluginSetupCard plugin="social" description="See how people feel about you" onClick={onConnect} />

  const total = countTotal(report.counts)
  const enough = total >= MIN_SENTIMENT_ITEMS
  const score = sentimentScore(report.counts)
  const change = report.previousScore === null ? null : score - report.previousScore

  return (
    <TooltipProvider>
      <div className={cn("space-y-4 transition-opacity", loading && "pointer-events-none opacity-60")} aria-busy={loading}>
        <section aria-labelledby="mood-title" className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="mood-title" className="text-base font-semibold">How people feel about you</h2>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger aria-label="Date range"><SelectValue /></SelectTrigger>
              <SelectContent>{SENTIMENT_DAYS.map((value) => <SelectItem key={value} value={String(value)}>Last {value} days</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="mt-3 space-y-3">
            {report.reading ? (
              <>
                <div>
                  <p className="text-2xl font-semibold">{MOODS[report.reading.mood]}</p>
                  <p className="mt-1 text-sm">{report.reading.summary}</p>
                </div>
                {report.reading.signals.length > 0 && (
                  <ul className="text-sm">
                    {report.reading.signals.map((signal, index) => (
                      <li key={index} className="flex gap-2.5 border-t py-2.5">
                        <span role="img" aria-label={NAMES[signal.sentiment]} title={NAMES[signal.sentiment]} className={cn("mt-1.5 size-2.5 shrink-0 rounded-[3px]", FILLS[signal.sentiment])} />
                        <div className="min-w-0">
                          <p>{signal.text}</p>
                          <p className="text-muted-foreground">{SIGNAL_SOURCES[signal.source]}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : enough ? <p className="text-2xl font-semibold">{moodLabel(score)}</p>
              : <p role="status" className="text-sm text-muted-foreground">{report.hasData ? <>Couldn&apos;t read your numbers just now. <button type="button" className="underline" onClick={() => void load()}>Try again</button></> : "Your connected accounts have no numbers yet."}</p>}
            {enough && (
              <div className="space-y-3 border-t pt-3">
                <p className="text-sm">
                  <span className="font-semibold tabular-nums">Score {signed(score)}</span>
                  {change !== null && <span className="text-muted-foreground"> {change === 0 ? "Same as" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} from`} the {days} days before</span>}
                </p>
                <div className="flex"><MoodBar counts={report.counts} /></div>
                <Legend shares={sentimentShares(report.counts)} />
                <p className="text-sm text-muted-foreground">Based on {total.toLocaleString()} comments, messages, reviews and mentions</p>
              </div>
            )}
          </div>
          {report.unsorted > 0 && <p role="status" className="mt-3 text-sm text-muted-foreground">{report.unsorted.toLocaleString()} not sorted yet. <button type="button" className="underline" onClick={() => void load()}>Try again</button></p>}
          {report.partial && <p role="status" className="mt-3 text-sm text-muted-foreground">Some accounts couldn&apos;t be reached, so something may be missing.</p>}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">How this works</summary>
            <p className="mt-2">AI reads your website, social, business and ad numbers, plus any comments, messages, reviews and mentions, and works out how people feel. Numbers show what people do rather than what they say, so treat it as a guide. With {MIN_SENTIMENT_ITEMS} or more comments, messages, reviews or mentions you also get a score: the positive share minus the negative share, from −100 to +100.</p>
          </details>
        </section>

        {total > 0 && (
          <section aria-labelledby="sources-title" className={CARD}>
            <h2 id="sources-title" className="pb-2 text-base font-semibold">By source</h2>
            <Legend />
            <ul className="mt-2">
              {report.sources.map(({ kind, counts }) => (
                <li key={kind} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-20 shrink-0">{SOURCES[kind]}</span>
                  <MoodBar counts={counts} />
                  <span className="w-12 shrink-0 text-right tabular-nums text-muted-foreground">{countTotal(counts).toLocaleString()}</span>
                </li>
              ))}
            </ul>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">Show the numbers</summary>
              <table className="mt-2 w-full tabular-nums">
                <thead className="text-muted-foreground"><tr><th scope="col" className="py-1.5 text-left font-normal">Source</th>{SENTIMENTS.map((key) => <th key={key} scope="col" className="py-1.5 text-right font-normal">{NAMES[key]}</th>)}</tr></thead>
                <tbody>{report.sources.map(({ kind, counts }) => <tr key={kind} className="border-t"><th scope="row" className="py-1.5 text-left font-normal">{SOURCES[kind]}</th>{SENTIMENTS.map((key) => <td key={key} className="py-1.5 text-right">{counts[key].toLocaleString()}</td>)}</tr>)}</tbody>
              </table>
            </details>
          </section>
        )}

        {(report.likes.length > 0 || report.dislikes.length > 0) && (
          <section aria-label="What people talk about" className={cn(CARD, "grid gap-6 sm:grid-cols-2")}>
            <Topics title="What people like" rows={report.likes} side="liked" none="Nothing stands out yet" />
            <Topics title="What bothers people" rows={report.dislikes} side="disliked" none="No complaints found" />
          </section>
        )}

        {report.replies.length > 0 && (
          <section aria-labelledby="replies-title" className={CARD}>
            <h2 id="replies-title" className="text-base font-semibold">Worth a reply</h2>
            <p className="mb-3 text-sm text-muted-foreground">Questions and complaints with no answer yet</p>
            <ul>
              {report.replies.map(({ item, sentiment }) => (
                <ReplyRow
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  sentiment={sentiment}
                  onLabel={async (value) => {
                    await request("sentiment", { method: "PATCH", body: { companyId, item, sentiment: value } })
                    await load()
                  }}
                  onReply={async (text) => {
                    await request("inbox", { method: "POST", body: { companyId, item, text } })
                    toast.success("Reply sent")
                    setReport((current) => current && { ...current, replies: current.replies.filter((row) => row.item !== item) })
                  }}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </TooltipProvider>
  )
}
