import { hostOf, type FlowState, type FlowStep } from "@/lib/marketing-flow"

/** What a Marketing step made, shown in the chat as a card that opens it. */
export type RunCard = { step: FlowStep; title: string; detail: string }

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

/** What a finished step did, from what it saved. Only says what the results show. */
export function didLabels(step: FlowStep, flow: FlowState, skipped: boolean): string[] {
  if (skipped) return ["Skipped"]
  switch (step) {
    case "research": {
      const host = hostOf(flow.website || "")
      return [host ? `Read ${host}` : "Saved what you told me"]
    }
    case "competitors": {
      const searches = (flow.competitors?.searches ?? []).slice(0, 2).map((search) => `Searched for ${search}`)
      return [...(searches.length ? searches : ["Searched for competitors"]), ...(flow.competitors?.ads?.length ? ["Looked at the ads they’re running"] : [])]
    }
    case "audiences": return [flow.audiences?.length ? `Picked ${plural(flow.audiences.length, "group")} of buyers` : "Looked for groups of buyers"]
    case "customers": return ["Searched for companies that could buy", ...(flow.people?.length ? [`Found who to contact at ${plural(new Set(flow.people.map((person) => person.customerId)).size, "company", "companies")}`] : [])]
    case "emails": return [`Wrote ${plural(flow.emails?.length ?? 0, "email")}`]
    case "social": return [`Wrote ${plural(flow.social?.posts.length ?? 0, "post")}`]
    case "ads": return [`Wrote ${plural(flow.ads?.length ?? 0, "ad")}`]
    case "articles": return [`Wrote ${plural(flow.articles?.ids.length ?? 0, "article")}`]
  }
}

/** The card for a step that made something to open. */
export function runCard(step: FlowStep, flow: FlowState, skipped: boolean): RunCard | null {
  if (skipped) return null
  if (step === "customers") {
    const names = (list: string[]) => Array.from(new Set(list.filter(Boolean))).slice(0, 3).join(", ")
    if (flow.people?.length) return { step, title: plural(flow.people.length, "person", "people") + " to contact", detail: names(flow.people.map((person) => person.company)) }
    if (flow.customers?.length) return { step, title: plural(flow.customers.length, "company", "companies") + " to contact", detail: names(flow.customers.map((customer) => customer.name)) }
  }
  if (step === "emails" && flow.emails?.length) return { step, title: flow.emails[0].subject || "Emails", detail: plural(flow.emails.length, "draft email") }
  if (step === "social" && flow.social?.posts.length) return { step, title: flow.social.posts[0].title || "Posts", detail: plural(flow.social.posts.length, "draft post") }
  if (step === "ads" && flow.ads?.length) return { step, title: flow.ads[0].headline || "Ads", detail: plural(flow.ads.length, "draft ad") }
  if (step === "articles" && flow.articles?.ids.length) return { step, title: plural(flow.articles.ids.length, "article"), detail: "Drafts in your Library" }
  return null
}
