import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore"

import { db } from "./firebase"
import type { Project } from "./projects"

/*
 * Autopilot: an automation is a project record with a job to do. The job says
 * what it does, the project's status says whether it is on, and the daily job
 * (app/api/cron/invoice-reminders) or Run now runs it and writes down what happened.
 */

export type AutomationJob = "invoice-reminders" | "social-posts" | "customer-follow-ups" | "find-leads" | "run-ads"

export const AUTOMATION_CATEGORIES = ["Billing", "Customers", "Marketing", "Sales"] as const
export type AutomationCategory = (typeof AUTOMATION_CATEGORIES)[number]

export const AUTOMATION_JOBS: { key: AutomationJob; title: string; prompt: string; sentence: string; category: AutomationCategory; steps: { title: string; text: string }[]; live: boolean; featured: boolean; words: RegExp }[] = [
  {
    key: "social-posts",
    title: "Social media posts",
    prompt: "Schedule social posts",
    sentence: "Publish approved posts on the days you choose",
    category: "Marketing",
    steps: [{ title: "Pick the next post", text: "The oldest approved post that hasn't gone out" }, { title: "Publish it", text: "To the connected social accounts" }],
    live: false,
    featured: false,
    words: /\b(social|posts?|posting|publish|instagram|facebook|linkedin|tiktok)\b/i,
  },
  {
    key: "customer-follow-ups",
    title: "Customer follow-ups",
    prompt: "Follow up with customers",
    sentence: "Check in with customers who haven't heard from you in a while",
    category: "Customers",
    steps: [{ title: "Find customers to contact", text: "Those who haven't replied" }, { title: "Send a follow-up", text: "By email" }],
    live: false,
    featured: false,
    words: /\b(follow|customers?|leads?|repl(y|ied|ies))\b/i,
  },
  {
    key: "invoice-reminders",
    title: "Invoice reminders",
    prompt: "Send invoice reminders",
    sentence: "Email a reminder before an invoice is due, on the day, and after it's late",
    category: "Billing",
    steps: [{ title: "Check open invoices", text: "Due within 3 days, due today, or 7 and 14 days late" }, { title: "Send reminders", text: "One email per stage, to the billing email on the invoice" }],
    live: true,
    featured: true,
    words: /\b(invoices?|unpaid|overdue|payments?|owed?)\b/i,
  },
  {
    key: "find-leads",
    title: "Find leads",
    prompt: "Find leads for my business",
    sentence: "Find companies and people that match your ideal customer",
    category: "Sales",
    steps: [{ title: "Search your market", text: "Look for companies and people that match your ideal customer" }, { title: "Add the matches", text: "Save new leads to your Leads list" }],
    live: false,
    featured: true,
    words: /\b(find|finding|search|source|prospect|discover|identify)\b.*\bleads?\b|\bleads?\b.*\b(find|finding|search|source|prospect|discover|identify)\b/i,
  },
  {
    key: "run-ads",
    title: "Run ads",
    prompt: "Run ads for my business",
    sentence: "Plan and launch ads that bring in new customers",
    category: "Marketing",
    steps: [{ title: "Choose the audience", text: "Pick who the ads should reach" }, { title: "Launch the ads", text: "Put the ads live and track their results" }],
    live: false,
    featured: true,
    words: /\b(ads?|advertis(e|ing)|promote|promotion)\b/i,
  },
]

/** The job a request describes. Invoices win over the broader words, e.g. "follow up on unpaid invoices". */
export function jobFromRequest(request: string): AutomationJob | undefined {
  return [...AUTOMATION_JOBS].reverse().find((job) => job.words.test(request))?.key
}

export function automationJob(project: Pick<Project, "automation">) {
  return AUTOMATION_JOBS.find((job) => job.key === project.automation?.job)
}

/**
 * What an automation can work on. Each type has one job, so choosing the type
 * chooses what happens to it. Products have no job yet.
 */
export const AUTOMATION_CONTENT = {
  posts: { label: "Social media posts", plural: "posts", singular: "post", job: "social-posts" },
  customers: { label: "Customers", plural: "customers", singular: "customer", job: "customer-follow-ups" },
  invoices: { label: "Invoices", plural: "invoices", singular: "invoice", job: "invoice-reminders" },
  products: { label: "Products", plural: "products", singular: "product", job: undefined },
  ads: { label: "Ads", plural: "ads", singular: "ad", job: "run-ads" },
  audiences: { label: "Audiences", plural: "audiences", singular: "audience", job: "find-leads" },
} as const satisfies Record<string, { label: string; plural: string; singular: string; job: AutomationJob | undefined }>

export type AutomationContentType = keyof typeof AUTOMATION_CONTENT

/** The type an automation works on: the saved one, or the one its job is about. */
export function automationContentType(project: Pick<Project, "automation">): AutomationContentType {
  const types = Object.keys(AUTOMATION_CONTENT) as AutomationContentType[]
  const job = project.automation?.job
  return project.automation?.content?.type ?? (job && types.find((type) => AUTOMATION_CONTENT[type].job === job)) ?? "posts"
}

export type AutomationState = "active" | "attention" | "not-started" | "paused" | "stopped" | "setup"

export const AUTOMATION_STATES: Record<AutomationState, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-emerald-600" },
  attention: { label: "Needs attention", dot: "bg-red-600" },
  "not-started": { label: "Not started", dot: "bg-muted-foreground/40" },
  paused: { label: "Paused", dot: "bg-amber-500" },
  stopped: { label: "Stopped", dot: "bg-muted-foreground" },
  setup: { label: "Not set up", dot: "bg-muted-foreground/40" },
}

/** Only a job we can really run counts as on. Anything else is not set up, whatever its saved status. */
export function automationState(project: Pick<Project, "automation" | "automationStats" | "status" | "isArchived">): AutomationState {
  if (project.status === "review") return "not-started"
  if (!automationJob(project)?.live) return "setup"
  if (project.status === "done") return "stopped"
  // The daily job skips archived automations.
  if (project.status !== "in-progress" || project.isArchived) return "paused"
  return project.automationStats?.lastError || project.automationStats?.waiting ? "attention" : "active"
}

/** "2 hours ago", or "Never". */
export function lastRunLabel(iso?: string, now = Date.now()) {
  const at = iso ? Date.parse(iso) : NaN
  if (Number.isNaN(at)) return "Never"
  const minutes = Math.max(0, Math.round((now - at) / 60_000))
  if (minutes < 1) return "Just now"
  const [count, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [Math.round(minutes / 60), "hour"] : [Math.round(minutes / 1440), "day"]
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`
}

/** One line in the activity log. Written by the server only. */
export interface AutomationRun {
  id: string
  companyId: string
  projectId: string
  title: string
  /** Counts up from 1 for each automation. */
  number: number
  event?: "status"
  trigger: "scheduled" | "manual"
  status: "successful" | "failed" | "waiting"
  summary: string
  /** ISO time. */
  at: string
  durationMs: number
}

export const RUN_STATUSES: Record<AutomationRun["status"], { label: string; dot: string }> = {
  successful: { label: "Successful", dot: "bg-emerald-600" },
  failed: { label: "Failed", dot: "bg-red-600" },
  waiting: { label: "Waiting for approval", dot: "bg-amber-500" },
}

/** A company's automation activity, newest first. */
export async function getAutomationRuns(companyId: string): Promise<AutomationRun[]> {
  const snapshot = await getDocs(query(collection(db, "automationRuns"), where("companyId", "==", companyId)))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<AutomationRun, "id">), id: item.id }))
    .sort((a, b) => b.at.localeCompare(a.at))
}

export function watchAutomationRuns(companyId: string, onChange: (runs: AutomationRun[]) => void, onError: (error: Error) => void) {
  return onSnapshot(query(collection(db, "automationRuns"), where("companyId", "==", companyId)), (snapshot) => {
    onChange(snapshot.docs.map((item) => ({ ...item.data(), id: item.id } as AutomationRun)).sort((a, b) => b.at.localeCompare(a.at)))
  }, onError)
}
