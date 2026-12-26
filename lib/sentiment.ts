/** How people feel about a company, from its website, social, business and ad numbers and what people write. Shared by the browser and the server. */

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

export const MOODS = { positive: "Positive", mixed: "Mixed", negative: "Negative" } as const
export type Mood = keyof typeof MOODS

export const SIGNAL_SOURCES = { website: "Website", social: "Social", business: "Business", ads: "Ads", feedback: "Comments and reviews" } as const
export type SignalSource = keyof typeof SIGNAL_SOURCES

/** What a recommendation is about. At most one of each is given. */
export const RECOMMENDATION_KINDS = ["website", "ads", "social", "email", "reviews"] as const
export type RecommendationKind = (typeof RECOMMENDATION_KINDS)[number]

/** What to do, why with the number behind it, and what its link says. */
export interface Recommendation {
  kind: RecommendationKind
  text: string
  reason: string
  /** Two or three words, e.g. "Add link". */
  action?: string
}

/** The AI's overall reading, pieced together from everything the company has connected. */
export interface SentimentReading {
  mood: Mood
  /** One or two short paragraphs. */
  summary: string[]
  signals: { source: SignalSource; sentiment: Sentiment; text: string }[]
  recommendations: Recommendation[]
}

/** What GET /api/social/sentiment returns. */
export interface SentimentReport {
  /** When everything was last read, in milliseconds. */
  updatedAt: number
  /** The company has website analytics, a social account, a Google listing or Meta ads connected. */
  connected: boolean
  /** There was something to read. When true and `reading` is null, the AI couldn't be reached. */
  hasData: boolean
  reading: SentimentReading | null
  counts: SentimentCounts
  /** Score for the same number of days before. Null when there was too little to compare with. */
  previousScore: number | null
  sources: { kind: InboxKind; counts: SentimentCounts }[]
  likes: TopicCount[]
  dislikes: TopicCount[]
  replies: { item: InboxItem; sentiment: Sentiment }[]
  /** The newest things people wrote. */
  recent: { kind: InboxKind; sentiment: Sentiment; text: string }[]
  /** Share of comments that were positive, in even steps across the period. Steps with none are left out. */
  positiveTrend: { label: string; value: number }[]
  visitors: { total: number; daily: { label: string; value: number }[] } | null
  /** Numbers that can be compared with the period before. */
  movers: { label: string; now: number; before: number }[]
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

export function moodOf(score: number): Mood {
  return score >= 30 ? "positive" : score > -30 ? "mixed" : "negative"
}
