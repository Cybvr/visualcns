"use client"

import { useEffect, useState } from "react"

import { useAuth } from "@/components/auth-provider"
import type { ReportExtras, ReportOverview, ReportSocial } from "@/lib/report-extras"
import { countTotal, MIN_SENTIMENT_ITEMS, MOODS, sentimentScore, SIGNAL_SOURCES, type SentimentReport } from "@/lib/sentiment"
import { platformLabel } from "@/lib/social"
import { useSocialRequest } from "@/lib/social-client"

type Account = { platform: string; available: boolean; followers?: number | null; followerChange?: number | null; reach?: number | null; views?: number | null; interactions?: number | null }
type Post = { title: string; likes: number; comments: number; shares: number; saves: number }
type Ads = { currency: string; spend: number; impressions: number; clicks: number; conversions: number; days: number }

const number = (value: number) => new Intl.NumberFormat("en-US").format(value)

function overviewFrom(report: SentimentReport, days: number): ReportOverview | null {
  if (!report.reading) return null
  const score = sentimentScore(report.counts)
  return {
    period: `Last ${days} days`,
    mood: MOODS[report.reading.mood],
    summary: report.reading.summary,
    score: countTotal(report.counts) >= MIN_SENTIMENT_ITEMS ? `${score > 0 ? "+" : score < 0 ? "−" : ""}${Math.abs(score)}` : "",
    signals: report.reading.signals.map(({ sentiment, text, source }) => ({ sentiment, text, source: SIGNAL_SOURCES[source] })),
  }
}

function socialFrom(numbers: { accounts: Account[]; posts: Post[] } | null, ads: Ads | null): ReportSocial | null {
  const cards: ReportSocial["cards"] = []
  if (ads?.days) {
    // The currency's letters rather than its sign: the PDF's font has no naira sign.
    const money = (value: number) => ads.currency
      ? new Intl.NumberFormat("en-US", { style: "currency", currency: ads.currency, currencyDisplay: "code", maximumFractionDigits: value < 10 ? 2 : 0 }).format(value).replace(/\s/g, " ")
      : number(Math.round(value))
    cards.push({ title: "Meta Ads", stats: [
      { label: "Spent", value: money(ads.spend) },
      { label: "Seen", value: number(ads.impressions) },
      { label: "Clicks", value: number(ads.clicks) },
      ...(ads.clicks ? [{ label: "Cost per click", value: money(ads.spend / ads.clicks) }] : []),
      { label: "Results", value: number(ads.conversions) },
    ] })
  }
  for (const account of numbers?.accounts ?? []) {
    const stats = [
      { label: "Followers", value: account.followers },
      { label: "New followers", value: account.followerChange, signed: true },
      { label: "Reach", value: account.reach },
      { label: "Views", value: account.views },
      { label: "Engagement", value: account.interactions },
    ].flatMap(({ label, value, signed }) => typeof value === "number" ? [{ label, value: `${signed && value > 0 ? "+" : ""}${number(value)}` }] : [])
    if (stats.length) cards.push({ title: platformLabel(account.platform), stats })
  }
  const posts = (numbers?.posts ?? []).map((post) => ({ title: post.title, values: [post.likes, post.comments, post.shares, post.saves] }))
  return cards.length || posts.length ? { period: "Last 30 days", cards, posts } : null
}

/** The Overview and Social parts of the export, loaded once `enabled`. `missed` names what couldn't be loaded, so it is left out knowingly. */
export function useReportExtras(companyId: string, days: number, enabled: boolean) {
  const request = useSocialRequest()
  const { user } = useAuth()
  const [state, setState] = useState<{ extras: ReportExtras; missed: string[] } | null>(null)

  useEffect(() => {
    if (!enabled || !user) return
    let active = true
    setState(null)
    const id = encodeURIComponent(companyId)
    const missed = new Set<string>()
    const attempt = <T,>(name: string, run: Promise<T>) => run.catch((error) => {
      console.error(`Report: ${name} couldn't be loaded`, error)
      missed.add(name)
      return null
    })
    const readAds = async () => {
      const response = await fetch(`/api/meta-ads?companyId=${id}&numbers=1`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
      if (!response.ok) throw new Error(`Meta Ads request failed (${response.status})`)
      return (await response.json()).numbers as Ads | null
    }
    void Promise.all([
      attempt("Overview", request<SentimentReport>(`sentiment?companyId=${id}&days=${days}`)),
      attempt("Social", request<{ accounts: Account[]; posts: Post[] }>(`analytics?companyId=${id}`)),
      attempt("Meta Ads", readAds()),
    ]).then(([sentiment, numbers, ads]) => {
      if (!active) return
      if (sentiment?.hasData && !sentiment.reading) missed.add("Overview")
      setState({ extras: { overview: sentiment && overviewFrom(sentiment, days), social: socialFrom(numbers, ads) }, missed: [...missed] })
    })
    return () => { active = false }
  }, [companyId, days, enabled, request, user])

  return { extras: state?.extras ?? null, missed: state?.missed ?? [], loading: enabled && !state }
}
