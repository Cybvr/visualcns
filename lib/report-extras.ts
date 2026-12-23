import type { SentimentView } from "@/lib/sentiment-view"

/**
 * The Overview and Social parts of an exported report, already worded for display,
 * so the preview and the PDF show exactly the same thing. Shared by the browser and the server.
 */
export type ReportOverview = SentimentView & { period: string }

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
