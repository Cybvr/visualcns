import type { ReportOverview, ReportSocial } from "@/lib/report-extras"
import type { SentimentReport } from "@/lib/sentiment"
import { sentimentView } from "@/lib/sentiment-view"
import { platformLabel } from "@/lib/social"

type Account = { platform: string; available: boolean; followers?: number | null; followerChange?: number | null; reach?: number | null; views?: number | null; interactions?: number | null }
type Post = { title: string; likes: number; comments: number; shares: number; saves: number }

const number = (value: number) => new Intl.NumberFormat("en-US").format(value)

export function overviewFrom(report: SentimentReport, days: number): ReportOverview | null {
  const view = sentimentView(report)
  return view && { ...view, period: `${days} days to ${new Date(report.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` }
}

export function socialFrom(numbers: { accounts: Account[]; posts: Post[] } | null): ReportSocial | null {
  const cards: ReportSocial["cards"] = []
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

