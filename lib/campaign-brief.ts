/**
 * The campaign brief: the one goal a campaign works toward, the platform it
 * runs on, and when it runs.
 */

export const BRIEF_PLATFORMS = ["Instagram", "Facebook", "Instagram and Facebook", "TikTok", "YouTube"] as const

export const BRIEF_GOALS = [
  { value: "awareness", label: "Increase awareness" },
  { value: "engagement", label: "Get more engagement" },
  { value: "traffic", label: "Get more website visits" },
  { value: "leads", label: "Get more sign-ups" },
  { value: "sales", label: "Increase sales" },
  { value: "installs", label: "Get more app installs" },
] as const

export type CampaignBrief = {
  platform: string
  goal: string
  /** yyyy-mm-dd */
  postFrom: string
  postTo: string
}

export const EMPTY_BRIEF: CampaignBrief = {
  platform: "Instagram",
  goal: "awareness",
  postFrom: "",
  postTo: "",
}

const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback)

/** A complete brief from whatever is saved, with blanks under it. Fields saved by older versions are dropped. */
export function resolveBrief(saved?: Partial<CampaignBrief> | null): CampaignBrief {
  const source: Record<string, unknown> = saved ?? {}
  return {
    platform: text(source.platform, EMPTY_BRIEF.platform),
    goal: text(source.goal, EMPTY_BRIEF.goal),
    postFrom: text(source.postFrom, ""),
    postTo: text(source.postTo, ""),
  }
}

export function goalLabel(value: string) {
  return BRIEF_GOALS.find((goal) => goal.value === value)?.label ?? value
}

export function formatBriefDate(value: string) {
  if (!value) return ""
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/** The campaign's public page. */
export function campaignSharePath(projectId: string) {
  return `/share/schedules/${encodeURIComponent(projectId)}`
}
