// No Firebase imports: the server runs automations from this too.
import type { Project } from "./projects"

/*
 * Autopilot: an automation is a piece of routine work handed to Gaia. It has an
 * instruction (the project's description), the content it works on, and a
 * schedule. At its time, or on Run now, Gaia carries out the instruction within
 * the laws in lib/server/automation-laws, and the run is written to the log.
 * A template is a ready-made instruction, content and schedule.
 */

export const AUTOMATION_GROUPS = ["Sales", "Customers", "Marketing", "Ecommerce", "Operations"] as const
export type AutomationGroup = (typeof AUTOMATION_GROUPS)[number]

/** What an automation can work on. Each maps to the records Gaia reads and may change. */
export const AUTOMATION_CONTENT = {
  leads: { label: "Leads", plural: "leads", singular: "lead" },
  customers: { label: "Customers", plural: "customers", singular: "customer" },
  campaigns: { label: "Campaigns", plural: "campaigns", singular: "campaign" },
  products: { label: "Products", plural: "products", singular: "product" },
  projects: { label: "Projects", plural: "projects", singular: "project" },
  invoices: { label: "Invoices", plural: "invoices", singular: "invoice" },
  audiences: { label: "Audiences", plural: "audiences", singular: "audience" },
  everything: { label: "Whole workspace", plural: "records", singular: "record" },
} as const satisfies Record<string, { label: string; plural: string; singular: string }>

export type AutomationContentType = keyof typeof AUTOMATION_CONTENT

export function isContentType(value: unknown): value is AutomationContentType {
  return typeof value === "string" && Object.hasOwn(AUTOMATION_CONTENT, value)
}

export type AutomationTemplate = {
  key: string
  icon: string
  homeAction?: string
  group: AutomationGroup
  title: string
  /** One line for the template list. */
  description: string
  /** What Gaia is told to do, in plain words. */
  instruction: string
  content: AutomationContentType
  /** Weekdays, 0 for Sunday. */
  days: number[]
  hour: number
  /** What a run counts, e.g. "leads added". */
  result: string
}

const WEEKLY = (day: number) => [day]
const DAILY = [0, 1, 2, 3, 4, 5, 6]
const WEEKDAYS_ONLY = [1, 2, 3, 4, 5]

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  { key: "find-leads", icon: "/task-icons/find-leads.svg", description: "Add new leads that match your audiences", group: "Sales", title: "Find new leads", content: "audiences", days: WEEKLY(1), hour: 9, result: "leads added",
    instruction: "Search the web for companies that match each audience, and add up to 10 new leads with their name, company, website and why they fit. Skip anyone already in Leads." },
  { key: "score-leads", icon: "/task-icons/score-leads.svg", description: "Rate each lead on how well it fits", group: "Sales", title: "Score your leads", content: "leads", days: DAILY, hour: 8, result: "leads scored",
    instruction: "Score each new or contacted lead from 1 to 10 on how well it fits, and write the reason in its notes. Move strong fits to Qualified." },
  { key: "lead-intros", icon: "/task-icons/lead-intros.svg", description: "Write an intro email for each new lead", group: "Sales", title: "Draft lead intros", content: "leads", days: WEEKLY(2), hour: 9, result: "intros drafted",
    instruction: "Draft a short, personal intro email for each new lead that has an email address and hasn't been contacted. Save each as a draft for me to send." },

  { key: "welcome-notes", icon: "/task-icons/welcome-notes.svg", homeAction: "Set up welcome notes", description: "Draft welcome emails for new customers every Monday.", group: "Customers", title: "Welcome new customers", content: "customers", days: WEEKLY(1), hour: 10, result: "notes drafted",
    instruction: "Draft a warm welcome email for each customer added in the last 7 days. Save each as a draft for me to send." },
  { key: "check-ins", icon: "/task-icons/check-ins.svg", description: "Check in with customers you haven't heard from", group: "Customers", title: "Draft check-in emails", content: "customers", days: WEEKLY(3), hour: 10, result: "emails drafted",
    instruction: "Draft a friendly check-in email for each customer we haven't been in touch with for 30 days or more. Save each as a draft for me to send." },
  { key: "clean-customers", icon: "/task-icons/clean-customers.svg", description: "Tidy and complete customer records", group: "Customers", title: "Clean up customer records", content: "customers", days: WEEKLY(5), hour: 16, result: "records fixed",
    instruction: "Fix customer records: tidy names and emails, fill in missing details you can find, and note likely duplicates in their notes." },

  { key: "social-posts", icon: "/task-icons/social-posts.svg", homeAction: "Set up social posts", description: "Prepare next week’s social posts from your campaigns.", group: "Marketing", title: "Draft next week’s posts", content: "campaigns", days: WEEKLY(4), hour: 10, result: "posts written",
    instruction: "Write next week's social posts for each campaign, one a day, in the campaign's voice. Save them as draft posts." },
  { key: "draft-ads", icon: "/task-icons/draft-ads.svg", description: "Write a new ad for your products", group: "Marketing", title: "Draft new ads", content: "products", days: WEEKLY(2), hour: 16, result: "ads drafted",
    instruction: "Write one new ad for the products, with a headline, text and call to action. Save it as a draft ad on the Marketing page." },
  { key: "newsletter", icon: "/task-icons/newsletter.svg", description: "Write this month's newsletter", group: "Marketing", title: "Write the newsletter", content: "products", days: WEEKLY(1), hour: 9, result: "newsletters drafted",
    instruction: "Write this month's newsletter featuring the products, with a short intro, a section per product and a call to action. Save it as a document. If this repeats, only write it in the first week of the month." },

  { key: "product-descriptions", icon: "/task-icons/product-descriptions.svg", description: "Write descriptions for your products", group: "Ecommerce", title: "Write product descriptions", content: "products", days: WEEKLY(3), hour: 9, result: "descriptions written",
    instruction: "Write a clear, selling description for each product that has none, plus 3 to 5 \"what's included\" points if it has none, and save them on the product." },
  { key: "fix-listings", icon: "/task-icons/fix-listings.svg", description: "Fill gaps in your product listings", group: "Ecommerce", title: "Fix product listings", content: "products", days: WEEKLY(4), hour: 9, result: "listings fixed",
    instruction: "Check each product listing for a missing category, type, tags or included points, fix what you can, and list what needs me, such as a missing image or price, in a task." },
  { key: "stock-reorders", icon: "/task-icons/stock-reorders.svg", description: "Plan what to restock from your sales", group: "Ecommerce", title: "Plan stock reorders", content: "products", days: WEEKLY(1), hour: 8, result: "items to reorder",
    instruction: "Look at each product's sales and recent orders, and write a reorder plan as a document: what is selling, what to restock or promote, and how many." },

  { key: "project-progress", icon: "/task-icons/project-progress.svg", description: "Update each project's progress and status", group: "Operations", title: "Update project progress", content: "projects", days: WEEKDAYS_ONLY, hour: 17, result: "projects updated",
    instruction: "Update each project's progress from its finished and open tasks, and add a one-line status note." },
  { key: "payment-requests", icon: "/task-icons/payment-requests.svg", description: "Write a payment request for each unpaid invoice", group: "Operations", title: "Draft payment requests", content: "invoices", days: WEEKLY(2), hour: 10, result: "requests drafted",
    instruction: "Draft a polite payment request email for each unpaid invoice that is due or late. Save each as a draft for me to send." },
  { key: "weekly-summary", icon: "/task-icons/weekly-summary.svg", homeAction: "Set up weekly summaries", description: "Summarize progress and outstanding work every Friday.", group: "Operations", title: "Review your week", content: "everything", days: WEEKLY(5), hour: 16, result: "summaries written",
    instruction: "Write a short summary of the week: projects, invoices, leads and anything that needs me. Save it as a document." },
]

/** Kinds of content that are campaigns, which the app no longer shows. Tasks already set to them keep working. */
const HIDDEN_CONTENT: AutomationContentType[] = ["campaigns", "projects"]
export const isOfferedContent = (type: AutomationContentType) => !HIDDEN_CONTENT.includes(type)
/** The templates people can pick from. */
export const OFFERED_TEMPLATES = AUTOMATION_TEMPLATES.filter((template) => isOfferedContent(template.content))

export function automationTemplate(project: Pick<Project, "automation">) {
  return AUTOMATION_TEMPLATES.find((template) => template.key === project.automation?.template)
}

/** The content an automation works on: the saved type, its template's, or the whole workspace. */
export function automationContentType(project: Pick<Project, "automation">): AutomationContentType {
  const saved = project.automation?.content?.type
  return isContentType(saved) ? saved : automationTemplate(project)?.content ?? "everything"
}

export type AutomationState = "active" | "attention" | "not-started" | "paused" | "stopped" | "setup"

export const AUTOMATION_STATES: Record<AutomationState, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-emerald-600" },
  attention: { label: "Needs fixing", dot: "bg-red-600" },
  "not-started": { label: "Not started", dot: "bg-muted-foreground/40" },
  paused: { label: "Paused", dot: "bg-amber-500" },
  stopped: { label: "Stopped", dot: "bg-muted-foreground" },
  setup: { label: "Not set up", dot: "bg-muted-foreground/40" },
}

/** Whether it runs by itself: only once someone has turned it on. Being in progress, as campaigns are from the start, isn't enough. */
export function isTurnedOn(project: Pick<Project, "automation" | "status" | "isArchived">) {
  return project.automation?.enabled === true && project.status === "in-progress" && project.isArchived !== true
}

/** Without an instruction there is nothing to do, so it is not set up, whatever its saved status. */
export function automationState(project: Pick<Project, "automation" | "automationStats" | "status" | "isArchived" | "description">): AutomationState {
  if (!project.description?.trim()) return "setup"
  if (project.status === "review") return "not-started"
  if (project.status === "done") return "stopped"
  // The daily job skips archived automations.
  if (project.status !== "in-progress" || project.isArchived) return "paused"
  if (!isTurnedOn(project)) return "not-started"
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
  status: "running" | "successful" | "failed" | "waiting"
  summary: string
  /** How many things it made or changed, and what they are, e.g. "leads added". */
  count?: number
  result?: string
  /** What Gaia did, one line each. */
  actions?: string[]
  /** What the laws stopped, one line each. */
  blocked?: string[]
  /** ISO time. */
  at: string
  durationMs: number
}

export const RUN_STATUSES: Record<AutomationRun["status"], { label: string; dot: string }> = {
  running: { label: "Running", dot: "bg-sky-500" },
  successful: { label: "Successful", dot: "bg-emerald-600" },
  failed: { label: "Failed", dot: "bg-red-600" },
  waiting: { label: "Waiting for approval", dot: "bg-amber-500" },
}
