import type { AutomationContentType } from "@/lib/automations"

/*
 * The laws every Autopilot run works within. Gaia can only use the tools here,
 * only inside the automation's company, only change the content the automation
 * works on (and only the chosen items, when some were chosen), never send,
 * publish or delete, and only so many times per run. Everything it makes is a
 * draft for a person to check. Checked on the server before each tool call.
 */

export type AutomationScope = {
  projectId: string
  runId: string
  companyId: string
  contentType: AutomationContentType
  /** Only these items, when some were chosen. */
  ids?: string[]
  /** The platform's own company, which is the only one with Leads. */
  ownerCompany: boolean
}

/** Changes a run may make before it is stopped. */
export const MAX_ACTIONS = 25

const READ_TOOLS = ["query_workspace", "workspace_summary", "read_file", "find_client", "client_overview"]
const WRITE_TOOLS = ["update_record", "create_document", "save_draft"]
/** Tools a run may call. Anything else, such as sending, publishing or deleting, is refused. */
export const AUTOMATION_TOOL_NAMES = new Set([...READ_TOOLS, ...WRITE_TOOLS])

/** What each content type lets a run change. */
const WRITABLE: Record<AutomationContentType, string[]> = {
  leads: ["leads"],
  customers: ["customers"],
  campaigns: ["projects", "campaignCreatives"],
  products: ["storeProducts"],
  projects: ["projects"],
  invoices: [],
  audiences: [],
  everything: [],
}

/** The collection that holds the content's own items, which a selection narrows. */
export const CONTENT_COLLECTION: Record<AutomationContentType, string | null> = {
  leads: "leads",
  customers: "customers",
  campaigns: "projects",
  products: "storeProducts",
  projects: "projects",
  invoices: "invoices",
  audiences: null,
  everything: null,
}

/** The drafts each content type may save. */
const DRAFTS: Record<AutomationContentType, DraftKind[]> = {
  leads: ["email"],
  customers: ["email"],
  campaigns: ["post"],
  products: ["ad"],
  projects: [],
  invoices: ["email"],
  audiences: ["lead"],
  everything: [],
}

export type DraftKind = "email" | "post" | "ad" | "lead"

/** Fields a run never changes: identity, money, publishing and Autopilot's own settings. */
const LOCKED_FIELDS = new Set([
  "id", "companyId", "createdAt", "createdBy",
  "price", "compareAt", "sales", "amount", "lineItems", "status", "isArchived",
  "automation", "automationStats", "timerStartedAt", "doNotCall",
])

export type LawCheck = { ok: true } | { ok: false; reason: string }

/** Whether a tool call is allowed, given what the run has already done. */
export function checkTool(scope: AutomationScope, name: string, args: Record<string, unknown>, actionsSoFar: number): LawCheck {
  if (!AUTOMATION_TOOL_NAMES.has(name)) return { ok: false, reason: `${name} isn't allowed in an automation.` }
  if (!WRITE_TOOLS.includes(name)) return { ok: true }
  if (actionsSoFar >= MAX_ACTIONS) return { ok: false, reason: `The limit of ${MAX_ACTIONS} changes per run was reached.` }

  if (name === "update_record") {
    const collection = String(args.collection || "")
    if (!WRITABLE[scope.contentType].includes(collection)) return { ok: false, reason: `This automation can't change ${collection}.` }
    const id = String(args.id || "")
    if (id === scope.projectId) return { ok: false, reason: "An automation can't change itself." }
    if (scope.ids && collection === CONTENT_COLLECTION[scope.contentType] && !scope.ids.includes(id)) {
      return { ok: false, reason: "That item isn't one of the ones chosen for this automation." }
    }
    let patch: Record<string, unknown> = {}
    try { patch = JSON.parse(String(args.patchJson || "{}")) } catch { return { ok: true } }
    const locked = Object.keys(patch).filter((key) => LOCKED_FIELDS.has(key))
    if (locked.length) return { ok: false, reason: `An automation can't change ${locked.join(", ")}.` }
    return { ok: true }
  }

  if (name === "save_draft") {
    const kind = String(args.kind || "") as DraftKind
    if (!DRAFTS[scope.contentType].includes(kind)) return { ok: false, reason: `This automation can't save ${kind} drafts.` }
    if (kind === "lead" && !scope.ownerCompany) return { ok: false, reason: "Leads can only be added for the platform's own company." }
    return { ok: true }
  }

  // Documents are always drafts for a person, inside the company.
  return { ok: true }
}

/** The laws, as Gaia is told them at the start of every run. */
export function lawsText(scope: AutomationScope) {
  const writable = WRITABLE[scope.contentType]
  const drafts = DRAFTS[scope.contentType]
  return [
    "Laws for this run:",
    "- Work only on this company's records. Never send, publish, delete, pay or launch anything.",
    `- You may change: ${writable.length ? writable.join(", ") : "nothing that already exists"}${scope.ids ? ", and only the chosen items" : ""}.`,
    `- You may save drafts of: ${drafts.length ? drafts.join(", ") : "none"}, plus documents.`,
    `- At most ${MAX_ACTIONS} changes in this run.`,
    "- If something you need is blocked, say so in your reply and carry on with the rest.",
    "- Your answer is posted in the task's chat. Write it as a normal message to the person: what you did and anything they should look at, in plain words.",
    "- End with one line that starts with \"Result:\" and the number of things you made or changed, e.g. \"Result: 4\".",
  ].join("\n")
}
