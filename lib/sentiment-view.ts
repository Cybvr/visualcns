import { countTotal, MIN_SENTIMENT_ITEMS, MOODS, moodOf, sentimentScore, sentimentShares, SENTIMENT_TOPICS, SENTIMENTS, type Mood, type Recommendation, type Sentiment, type SentimentReport, type TopicCount } from "@/lib/sentiment"

/**
 * What the Overview draws, worked out once so the page, the export preview and the PDF match.
 * With enough comments it is about what people wrote; otherwise about the company's numbers.
 */
export interface SentimentView {
  tone: Mood
  mood: string
  /** Paragraphs. */
  summary: string[]
  /** What the bar counts, e.g. "120 comments, messages, reviews and mentions". Empty when the bar says it itself. */
  basis: string
  bar: { sentiment: Sentiment; size: number; value: string; label: string; details: string[] }[]
  chart: { title: string; note: string; suffix: string; points: { label: string; value: number }[] } | null
  boxes: { title: string; sentiment: Sentiment; rows: { label: string; value: string; size: number }[] }[]
  recommendations: Recommendation[]
}

export const SENTIMENT_COLORS: Record<Sentiment, string> = { positive: "#3f51f5", neutral: "#a3a3a3", negative: "#dc2626" }

const COMMENT_NAMES: Record<Sentiment, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative" }
const signName = (sentiment: Sentiment, count: number) => sentiment === "positive" ? `positive ${count === 1 ? "sign" : "signs"}` : sentiment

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
    { title: "What people praise", sentiment: "positive", rows: topicRows(report.likes, "liked") },
    { title: "What people complain about", sentiment: "negative", rows: topicRows(report.dislikes, "disliked") },
  ]
  const moverRows = (up: boolean) => report.movers
    .map(({ label, now, before }) => ({ label, percent: Math.round(((now - before) / before) * 100) }))
    .filter(({ percent }) => up ? percent > 0 : percent < 0)
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
    .slice(0, 4)
    .map(({ label, percent }) => ({ label, value: `${signed(percent)}%`, size: Math.abs(percent) }))
  const moverBoxes: SentimentView["boxes"] = report.movers.length ? [
    { title: "Going up", sentiment: "positive", rows: moverRows(true) },
    { title: "Going down", sentiment: "negative", rows: moverRows(false) },
  ] : []

  const tone = report.reading?.mood ?? moodOf(score)
  const commentChart = enough && report.positiveTrend.length > 1
  return {
    tone,
    mood: MOODS[tone],
    summary: report.reading?.summary ?? [],
    basis: enough
      ? `${number(total)} comments, messages, reviews and mentions · score ${signed(score)}${change ? `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}` : ""}`
      : "",
    bar: SENTIMENTS.flatMap((sentiment) => {
      const details = signals.filter((signal) => signal.sentiment === sentiment).map((signal) => signal.text)
      const size = enough ? report.counts[sentiment] : details.length
      return size ? [{ sentiment, size, value: enough ? `${shares[sentiment]}%` : String(size), label: enough ? COMMENT_NAMES[sentiment] : signName(sentiment, size), details: enough ? [] : details }] : []
    }),
    chart: commentChart
      ? { title: "Positive comments over time", note: `${report.positiveTrend[0].value}% to ${report.positiveTrend[report.positiveTrend.length - 1].value}%`, suffix: "%", points: report.positiveTrend }
      : report.visitors && report.visitors.total > 0 && report.visitors.daily.length > 1
        ? { title: "Website visitors each day", note: `${number(report.visitors.total)} in total`, suffix: "", points: report.visitors.daily }
        : null,
    // Only what there is: a box with nothing in it is left out.
    boxes: [...(enough ? [] : moverBoxes), ...topicBoxes].filter((box) => box.rows.length > 0),
    recommendations: report.reading?.recommendations ?? [],
  }
}
