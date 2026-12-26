"use client"

import { useEffect, useState } from "react"

import { useAuth } from "@/components/auth-provider"
import type { ReportAds, ReportExtras } from "@/lib/report-extras"
import type { SentimentReport } from "@/lib/sentiment"
import { useSocialRequest } from "@/lib/social-client"

import { overviewFrom, socialFrom } from "@/lib/report-extras-view"

/** The Overview, Ads and Social parts of the export, loaded once `enabled`. `missed` names what couldn't be loaded, so it is left out knowingly. */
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
    const readAds = async (): Promise<ReportAds | null> => {
      const response = await fetch(`/api/meta-ads?companyId=${id}&numbers=1`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
      if (!response.ok) throw new Error(`Meta Ads request failed (${response.status})`)
      const { account, brand, numbers } = await response.json() as { account: unknown; brand?: string; numbers: ReportAds["numbers"] | null }
      if (account && !numbers) throw new Error("Meta Ads results could not be read")
      return numbers?.days ? { brand: brand || "Meta Ads", numbers } : null
    }
    void Promise.all([
      attempt("Overview", request<SentimentReport>(`sentiment?companyId=${id}&days=${days}`)),
      attempt("Social", request<{ accounts: { platform: string; available: boolean; followers?: number | null; followerChange?: number | null; reach?: number | null; views?: number | null; interactions?: number | null }[]; posts: { title: string; likes: number; comments: number; shares: number; saves: number }[] }>(`analytics?companyId=${id}`)),
      attempt("Meta Ads", readAds()),
    ]).then(([sentiment, numbers, ads]) => {
      if (!active) return
      if (sentiment?.hasData && !sentiment.reading) missed.add("Overview")
      setState({ extras: { overview: sentiment && overviewFrom(sentiment, days), ads, social: socialFrom(numbers) }, missed: [...missed] })
    })
    return () => { active = false }
  }, [companyId, days, enabled, request, user])

  return { extras: state?.extras ?? null, missed: state?.missed ?? [], loading: enabled && !state }
}
