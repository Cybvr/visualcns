import type { MetaAdsNumbers } from "@/components/company/meta-ads-results"
import type { SentimentView } from "@/lib/sentiment-view"

/**
 * The Overview, Ads and Social parts of an exported report, already worded for display,
 * so the preview and the PDF show exactly the same thing. Shared by the browser and the server.
 */
export type ReportOverview = SentimentView & { period: string }

export interface ReportSocial {
  period: string
  cards: { title: string; stats: { label: string; value: string }[] }[]
  /** `values` follow POST_COLUMNS. */
  posts: { title: string; values: number[] }[]
}

/** The ad account's business and its numbers, drawn like the Ads tab. */
export interface ReportAds {
  brand: string
  numbers: MetaAdsNumbers
}

export interface ReportExtras {
  overview: ReportOverview | null
  ads: ReportAds | null
  social: ReportSocial | null
}

export const POST_COLUMNS = ["Likes", "Comments", "Shares", "Saves"] as const

/** What a sent report is recorded as, so the company page can say when the last one went. */
export const CLIENT_REPORT = "clientReport"
