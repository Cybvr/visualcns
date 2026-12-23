/** How people feel about a company, from its comments, messages, reviews and mentions. Shared by the browser and the server. */

import type { InboxItem, InboxKind } from "@/lib/social"

export const SENTIMENTS = ["positive", "neutral", "negative"] as const
export type Sentiment = (typeof SENTIMENTS)[number]
export type SentimentCounts = Record<Sentiment, number>

export const SENTIMENT_DAYS = [7, 30, 90] as const
export type SentimentDays = (typeof SENTIMENT_DAYS)[number]

/** Fewer items than this say too little for a score. */
export const MIN_SENTIMENT_ITEMS = 20

/** A fixed list, so the same thing said in different words is counted together. */
export const SENTIMENT_TOPICS = {
  quality: { liked: "Good quality", disliked: "Poor quality" },
  design: { liked: "Design and look", disliked: "Design and look" },
  staff: { liked: "Friendly staff", disliked: "Unhelpful staff" },
  replies: { liked: "Quick replies", disliked: "Slow or no replies" },
  price: { liked: "Fair prices", disliked: "High or unclear prices" },
  delivery: { liked: "On time", disliked: "Delays" },
  ease: { liked: "Easy to deal with", disliked: "Hard to deal with" },
  choice: { liked: "Good choice", disliked: "Not enough choice" },
  results: { liked: "Good results", disliked: "Poor results" },
  trust: { liked: "Trusted", disliked: "Trust worries" },
} as const
export type SentimentTopic = keyof typeof SENTIMENT_TOPICS

export type TopicCount = { topic: SentimentTopic; count: number }

/** What GET /api/social/sentiment returns. */
export interface SentimentReport {
  /** The company has at least one social account or Google listing connected. */
  connected: boolean
  counts: SentimentCounts
  /** Score for the same number of days before. Null when there was too little to compare with. */
  previousScore: number | null
  sources: { kind: InboxKind; counts: SentimentCounts }[]
  likes: TopicCount[]
  dislikes: TopicCount[]
  replies: { item: InboxItem; sentiment: Sentiment }[]
  /** Items the AI hasn't sorted yet, left out of the numbers. */
  unsorted: number
  /** Some places couldn't be reached, so newer items may be missing. */
  partial: boolean
}

export const emptyCounts = (): SentimentCounts => ({ positive: 0, neutral: 0, negative: 0 })

export const countTotal = (counts: SentimentCounts) => counts.positive + counts.neutral + counts.negative

/** Whole percentages that always add up to 100. */
export function sentimentShares(counts: SentimentCounts): SentimentCounts {
  const total = countTotal(counts)
  if (!total) return emptyCounts()
  const exact = SENTIMENTS.map((key) => ({ key, value: (counts[key] / total) * 100 }))
  const shares = emptyCounts()
  for (const { key, value } of exact) shares[key] = Math.floor(value)
  const left = 100 - countTotal(shares)
  exact.sort((a, b) => (b.value % 1) - (a.value % 1)).slice(0, left).forEach(({ key }) => { shares[key] += 1 })
  return shares
}

/** Positive share minus negative share, from -100 to 100. */
export function sentimentScore(counts: SentimentCounts) {
  const shares = sentimentShares(counts)
  return shares.positive - shares.negative
}

export function moodLabel(score: number) {
  return score >= 30 ? "Mostly positive" : score > -30 ? "Mixed" : "Mostly negative"
}
