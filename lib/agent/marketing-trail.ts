import { FLOW_STEPS, hostOf, type FlowState, type FlowStep } from "@/lib/marketing-flow"

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** The line shown while a step runs. */
export function doingLabel(step: string, args: { website?: unknown; businessName?: unknown; skip?: unknown }) {
  if (args.skip === true) return "Skipping this one"
  switch (step) {
    case "research": {
      const host = typeof args.website === "string" ? hostOf(args.website) : ""
      return host ? `Reading ${host}` : args.businessName ? "Saving what you told me" : "Reading your website"
    }
    case "competitors": return "Searching for competitors"
    case "audiences": return "Working out who buys"
    case "customers": return "Finding people to contact"
    case "emails": return "Writing emails"
    case "social": return "Writing posts"
    case "ads": return "Writing ads"
    case "articles": return "Writing articles"
    default: return "Working on your marketing"
  }
}

const STEP_LABELS = new Set(FLOW_STEPS.map((step) => doingLabel(step.key, {})))
/** Whether a line says a Marketing step is running. */
export const isStepLabel = (label: string) => STEP_LABELS.has(label) || /^Reading \S+\.\S+$/.test(label)

/** What a finished step did, from what it saved. Only says what the results show. */
export function didLabels(step: FlowStep, flow: FlowState, skipped: boolean): string[] {
  if (skipped) return ["Skipped"]
  switch (step) {
    case "research": {
      const host = hostOf(flow.website || "")
      return [host ? `Read ${host}` : "Saved what you told me"]
    }
    case "competitors": {
      const count = flow.competitors?.competitors.length ?? 0
      return [count ? `Found ${plural(count, "competitor")}` : "Searched for competitors"]
    }
    case "audiences": return [flow.audiences?.length ? `Picked ${plural(flow.audiences.length, "group")} of buyers` : "Looked for groups of buyers"]
    case "customers": {
      const people = new Set((flow.people ?? []).map((person) => person.customerId)).size
      if (people) return [`Found ${plural(people, "person", "people")} to contact`]
      return [flow.customers?.length ? `Found ${plural(flow.customers.length, "company", "companies")} to contact` : "Searched for companies that could buy"]
    }
    case "emails": return [`Wrote ${plural(flow.emails?.length ?? 0, "email")}`]
    case "social": return [`Wrote ${plural(flow.social?.posts.length ?? 0, "post")}`]
    case "ads": return [`Wrote ${plural(flow.ads?.length ?? 0, "ad")}`]
    case "articles": return [`Wrote ${plural(flow.articles?.ids.length ?? 0, "article")}`]
  }
}
