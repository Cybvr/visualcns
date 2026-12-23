"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { SectionHeader } from "@/components/dashboard/section-header"

import { Share2 } from "lucide-react"
import { AnalyticsHeader, RefreshButton } from "@/components/company/analytics-header"
import { SocialIcon } from "@/components/company/social-icon"
import { platformLabel } from "@/lib/social"
import { useSocialRequest } from "@/lib/social-client"

type AccountNumbers = {
  id: string
  platform: string
  name?: string
  available: boolean
  followers?: number | null
  followerChange?: number | null
  reach?: number | null
  views?: number | null
  interactions?: number | null
}

type SocialNumbers = { accounts: AccountNumbers[]; posts: PostNumbers[]; updatedAt: number }

type PostNumbers = { creativeId: string; title: string; publishedAt: string; likes: number; comments: number; shares: number; saves: number }

const number = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 })

function Stat({ label, value, signed = false }: { label: string; value?: number | null; signed?: boolean }) {
  if (value === null || value === undefined) return null
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{signed && value > 0 ? "+" : ""}{number.format(value)}</p>
    </div>
  )
}

/**
 * Followers, reach and engagement from the company's connected social
 * accounts, plus how its recent posts did. Shows nothing until an account is connected.
 */
/**
 * `empty` stands in once loaded when there are no numbers to show. Given, accounts without numbers are left out
 * and it is told whether any account is connected, so its card can say so. `title` false drops the heading.
 * `only` narrows it: "business" is the Google listing alone, "social" everything else and the posts.
 */
export function SocialAnalytics({ companyId, empty, title = true, only }: { companyId: string; empty?: (connected: boolean) => ReactNode; title?: boolean; only?: "business" | "social" }) {
  const request = useSocialRequest()
  const [data, setData] = useState<SocialNumbers | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const version = useRef(0)

  /** Opens the saved numbers. With `refresh`, they are read again; the old ones stay up until then. */
  const load = useCallback(async (refresh = false) => {
    const current = ++version.current
    setRefreshing(refresh)
    try {
      const result = await request<SocialNumbers>(`analytics?companyId=${encodeURIComponent(companyId)}${refresh ? "&refresh=1" : ""}`)
      if (current !== version.current) return
      const isListing = (account: AccountNumbers) => account.platform === "google"
      setData(only === "business" ? { ...result, accounts: result.accounts.filter(isListing), posts: [] }
        : only === "social" ? { ...result, accounts: result.accounts.filter((account) => !isListing(account)) }
        : result)
    } catch {
      if (current !== version.current) return
      if (refresh) toast.error("Couldn't get the latest numbers. Please try again.")
      else setData(null)
    }
    setLoaded(true); setRefreshing(false)
  }, [companyId, request, only])
  useEffect(() => {
    void load()
    return () => { version.current += 1 }
  }, [load])

  const connected = Boolean(data?.accounts.length)
  const accounts = (empty ? data?.accounts.filter((account) => account.available) : data?.accounts) ?? []
  if (!data || (!accounts.length && !data.posts.length)) return loaded && empty ? <>{empty(connected)}</> : null

  return (
    <section aria-labelledby={title ? "social-analytics-title" : undefined} aria-label={title ? undefined : "Social"} className="mb-8">
      {title ? (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><SectionHeader id="social-analytics-title" title="Social" className="py-2" /></div>
          <RefreshButton refreshing={refreshing} onRefresh={() => void load(true)} />
        </div>
      ) : (
        <AnalyticsHeader
          icon={only === "business" ? <SocialIcon platform="google" className="size-5" /> : <Share2 className="size-5 shrink-0" aria-hidden="true" />}
          title={only === "business" ? accounts.find((account) => account.name)?.name || "Google Business" : "Social accounts"}
          refreshing={refreshing}
          onRefresh={() => void load(true)}
        />
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => (
          <div key={account.id} className="rounded-lg border border-border p-4">
            <p className="flex items-center gap-2 text-sm font-medium"><SocialIcon platform={account.platform} />{platformLabel(account.platform)}</p>
            {account.available ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Stat label="Followers" value={account.followers} />
                <Stat label="New followers (30 days)" value={account.followerChange} signed />
                <Stat label="Reach (30 days)" value={account.reach} />
                <Stat label="Views (30 days)" value={account.views} />
                <Stat label="Engagement (30 days)" value={account.interactions} />
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">No numbers yet.</p>
            )}
          </div>
        ))}
      </div>

      {data.posts.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-medium">Recent posts</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Likes</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Comments</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Shares</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Saves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.posts.map((post) => (
                <tr key={post.creativeId}>
                  <td className="max-w-0 truncate px-4 py-2">{post.title}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{number.format(post.likes)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{number.format(post.comments)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{number.format(post.shares)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{number.format(post.saves)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
