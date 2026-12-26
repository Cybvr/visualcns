import type { FlowState } from "@/lib/marketing-flow"

/*
 * Projects: each one holds one goal and its own Marketing run. A project starts
 * from a website or a description. The company's first project is its existing
 * run (marketingFlows/{companyId}), so nothing is moved or copied to make it.
 */

export const PROJECTS_COLLECTION = "marketingProjects"

export type ProjectStatus = "suggested" | "active" | "paused" | "done" | "dismissed"
export type ProjectPriority = "high" | "normal" | "low"

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "done", label: "Done" },
]
export const PROJECT_PRIORITIES: { value: ProjectPriority; label: string }[] = [
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
]

export type MarketingProject = {
  tasks?: { id: string; title: string; done: boolean; removed?: boolean }[]
  id: string
  companyId: string
  title: string
  /** What the project is for, in the company's words. */
  goal: string
  website?: string
  description?: string
  status: ProjectStatus
  priority: ProjectPriority
  /** The marketingFlows doc holding this project's run. The first project uses the company's own. */
  flowId: string
  /** For a suggested project: why Gaia suggested it. */
  reason?: string
  createdAt: string
  updatedAt: string
}

/** A project in a list, with a few counts from its run. */
export type ProjectListItem = MarketingProject & { done: number; skipped: string[]; library?: Pick<FlowState, "emails" | "ads" | "articles" | "updatedAt"> }

export const isProjectStatus = (value: unknown): value is ProjectStatus => ["suggested", "active", "paused", "done", "dismissed"].includes(String(value))
export const isProjectPriority = (value: unknown): value is ProjectPriority => ["high", "normal", "low"].includes(String(value))

/** Steps done in a run, skipped ones not counted. */
export function stepsDone(flow: FlowState | undefined) {
  if (!flow) return 0
  const keys = ["research", "competitors", "audiences", "customers", "emails", "social", "ads", "articles"] as const
  return keys.filter((key) => Boolean(flow[key]) && !flow.skipped?.includes(key)).length
}
