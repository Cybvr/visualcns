import { countTotal, MIN_SENTIMENT_ITEMS, MOODS, moodLabel, sentimentScore, sentimentShares, SENTIMENT_TOPICS, SENTIMENTS, type Sentiment, type SentimentReport, type TopicCount } from "@/lib/sentiment"

/**
 * What the Overview draws, worked out once so the page, the export preview and the PDF match.
 * With enough comments it is about what people wrote; otherwise about the company's numbers.
 */
export interface SentimentView {
  mood: string
  summary: string
  /** What the bar counts, e.g. "120 comments, messages, reviews and mentions". */
  basis: string
  bar: { sentiment: Sentiment; size: number; value: string; label: string; details: string[] }[]
  chart: { title: string; note: string; suffix: string; points: { label: string; value: number }[] } | null
  boxes: { title: string; sentiment: Sentiment; rows: { label: string; value: string; size: number }[]; none: string }[]
}

export const SENTIMENT_COLORS: Record<Sentiment, string> = { positive: "#3f51f5", neutral: "#a3a3a3", negative: "#dc2626" }

const COMMENT_NAMES: Record<Sentiment, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative" }
const SIGN_NAMES: Record<Sentiment, string> = { positive: "Good", neutral: "Neutral", negative: "Bad" }

const number = (value: number) => new Intl.NumberFormat("en-US").format(value)
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${number(Math.abs(value))}`

export function sentimentView(report: SentimentReport): SentimentView | null {
  const total = countTotal(report.counts)
  const enough = total >= MIN_SENTIMENT_ITEMS
  if (!report.reading && !enough) return null

  const score = sentimentScore(report.counts)
  const change = report.previousScore === null ? 0 : score - report.previousScore
  const shares = sentimentShares(report.counts)
  const signals = report.reading?.signals ?? []

  const topicRows = (rows: TopicCount[], side: "liked" | "disliked") => rows.map(({ topic, count }) => ({ label: SENTIMENT_TOPICS[topic][side], value: number(count), size: count }))
  const topicBoxes: SentimentView["boxes"] = [
    { title: "What people praise", sentiment: "positive", rows: topicRows(report.likes, "liked"), none: "Nothing stands out yet" },
    { title: "What people complain about", sentiment: "negative", rows: topicRows(report.dislikes, "disliked"), none: "No complaints found" },
  ]
  const moverRows = (up: boolean) => report.movers
    .map(({ label, now, before }) => ({ label, percent: Math.round(((now - before) / before) * 100) }))
    .filter(({ percent }) => up ? percent > 0 : percent < 0)
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
    .map(({ label, percent }) => ({ label, value: `${signed(percent)}%`, size: Math.abs(percent) }))
  const moverBoxes: SentimentView["boxes"] = report.movers.length ? [
    { title: "Going up", sentiment: "positive", rows: moverRows(true), none: "Nothing is up" },
    { title: "Going down", sentiment: "negative", rows: moverRows(false), none: "Nothing is down" },
  ] : []

  const commentChart = enough && report.positiveTrend.length > 1
  return {
    mood: report.reading ? MOODS[report.reading.mood] : moodLabel(score),
    summary: report.reading?.summary ?? "",
    basis: enough
      ? `${number(total)} comments, messages, reviews and mentions · score ${signed(score)}${change ? `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}` : ""}`
      : signals.length ? `From ${signals.length} ${signals.length === 1 ? "sign" : "signs"} in your numbers, not comments` : "",
    bar: SENTIMENTS.flatMap((sentiment) => {
      const details = signals.filter((signal) => signal.sentiment === sentiment).map((signal) => signal.text)
      const size = enough ? report.counts[sentiment] : details.length
      return size ? [{ sentiment, size, value: enough ? `${shares[sentiment]}%` : String(size), label: (enough ? COMMENT_NAMES : SIGN_NAMES)[sentiment], details: enough ? [] : details }] : []
    }),
    chart: commentChart
      ? { title: "Positive comments over time", note: `${report.positiveTrend[0].value}% to ${report.positiveTrend[report.positiveTrend.length - 1].value}%`, suffix: "%", points: report.positiveTrend }
      : report.visitors && report.visitors.daily.length > 1
        ? { title: "Website visitors each day", note: `${number(report.visitors.total)} in total`, suffix: "", points: report.visitors.daily }
        : null,
    boxes: enough ? topicBoxes : [...moverBoxes, ...(report.likes.length || report.dislikes.length ? topicBoxes : [])],
  }
}
