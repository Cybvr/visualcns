import type { Sentiment } from "@/lib/sentiment"

/**
 * The Overview and Social parts of an exported report, already worded for display,
 * so the preview and the PDF show exactly the same thing. Shared by the browser and the server.
 */
export interface ReportOverview {
  period: string
  mood: string
  summary: string
  /** Empty when there were too few comments and reviews for a score. */
  score: string
  signals: { sentiment: Sentiment; text: string; source: string }[]
}

export interface ReportSocial {
  period: string
  cards: { title: string; stats: { label: string; value: string }[] }[]
  /** `values` follow POST_COLUMNS. */
  posts: { title: string; values: number[] }[]
}

export interface ReportExtras {
  overview: ReportOverview | null
  social: ReportSocial | null
}

export const POST_COLUMNS = ["Likes", "Comments", "Shares", "Saves"] as const

export const SENTIMENT_COLORS: Record<Sentiment, string> = { positive: "#3f51f5", neutral: "#a3a3a3", negative: "#dc2626" }
