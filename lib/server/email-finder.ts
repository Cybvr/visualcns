import Firecrawl from "firecrawl"

import { hostOf, type Customer, type Person } from "@/lib/marketing-flow"
import { callTool, field, findTool, recordsOf } from "@/lib/server/alexandria"

/*
 * Email addresses for decision makers, best source first: Data Legion (through
 * Firecrawl, the top-ranked email finder there), then Hunter when there's a
 * key, then an address published on the company's own website, marked as such.
 */

export type EmailKeys = { hunter: string; firecrawl: string }

type Found = Pick<Person, "email" | "emailSource" | "emailScore">

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
// Addresses on a website that are never worth writing to.
const SKIP = /^(no-?reply|donotreply|privacy|abuse|postmaster|webmaster|unsubscribe|example|test|email|name|your)/i
// Inboxes most likely read by someone who decides, best first.
const PREFERRED = ["founder", "ceo", "hello", "hi", "contact", "info", "team", "sales", "partnerships", "marketing"]

function splitName(name: string) {
  const parts = name.replace(/\(.*?\)|,.*$/g, "").trim().split(/\s+/).filter(Boolean)
  return { first: parts[0] ?? "", last: parts.length > 1 ? parts[parts.length - 1] : "" }
}

async function fromHunter(key: string, domain: string, name: string): Promise<Found | null> {
  const { first, last } = splitName(name)
  if (!first || !last) return null
  const params = new URLSearchParams({ domain, first_name: first, last_name: last, api_key: key })
  try {
    const response = await fetch(`https://api.hunter.io/v2/email-finder?${params}`, { signal: AbortSignal.timeout(20000) })
    if (!response.ok) return null
    const body = (await response.json()) as { data?: { email?: string | null; score?: number | null } }
    const email = body.data?.email?.trim().toLowerCase()
    return email ? { email, emailSource: "hunter", emailScore: typeof body.data?.score === "number" ? body.data.score : undefined } : null
  } catch {
    return null
  }
}

/** Data Legion's email finder, through Firecrawl Alexandria. FIRECRAWL_EMAIL_PROVIDER and FIRECRAWL_EMAIL_CAPABILITY pin another tool. */
async function fromDataLegion(firecrawl: Firecrawl, domain: string, company: string, name: string): Promise<Found | null> {
  const { first, last } = splitName(name)
  if (!first || !last) return null
  const tool = await findTool(
    firecrawl,
    "Data Legion email finder: work email for a person from their name and company domain",
    (tool, words) => /legion/.test(words) && /email/.test(words) && !/verif/.test(tool.capability),
    { provider: process.env.FIRECRAWL_EMAIL_PROVIDER, capability: process.env.FIRECRAWL_EMAIL_CAPABILITY },
  )
  if (!tool) return null
  const options: Record<string, unknown> = {}
  const list = tool.options ?? []
  if (!list.length) Object.assign(options, { first_name: first, last_name: last, domain })
  for (const option of list) {
    const key = option.name
    if (/first/i.test(key)) options[key] = first
    else if (/last|surname/i.test(key)) options[key] = last
    else if (/full_?name|^name$/i.test(key)) options[key] = name
    else if (/domain|website|url/i.test(key)) options[key] = domain
    else if (/company|organi[sz]ation|employer/i.test(key)) options[key] = company || domain
  }
  if (list.some((option) => option.required && !(option.name in options))) return null
  const data = await callTool(firecrawl, tool, options, "Data Legion email finder")
  const records = data && typeof data === "object" && !Array.isArray(data) ? [data as Record<string, unknown>, ...recordsOf(data)] : recordsOf(data)
  for (const record of records) {
    const value = field(record, /^(email|work_?email|email_?address|professional_?email)$/i)
    const email = (Array.isArray(value) ? value[0] : value)
    const address = typeof email === "string" ? email.trim().toLowerCase() : typeof email === "object" && email ? String((email as Record<string, unknown>).address ?? (email as Record<string, unknown>).email ?? "").trim().toLowerCase() : ""
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(address)) continue
    const score = field(record, /^(score|confidence|confidence_?score|probability)$/i)
    const n = typeof score === "number" ? score : typeof score === "string" ? Number.parseFloat(score) : Number.NaN
    return { email: address, emailSource: "datalegion", emailScore: Number.isFinite(n) ? Math.round(n <= 1 ? n * 100 : n) : undefined }
  }
  return null
}

/** The best address published on the company's homepage or contact page, on its own domain. */
async function fromWebsite(firecrawl: Firecrawl, url: string, domain: string, name: string): Promise<Found | null> {
  const site = url.startsWith("http") ? url : `https://${url}`
  const pages = [site, new URL("/contact", site).toString()]
  const texts = await Promise.all(pages.map(async (page) => {
    try {
      const doc = await firecrawl.scrape(page, { formats: ["markdown"], onlyMainContent: false, timeout: 30000 })
      return doc.markdown ?? ""
    } catch {
      return ""
    }
  }))
  const found = Array.from(new Set(texts.join("\n").match(EMAIL) ?? []))
    .map((email) => email.toLowerCase().replace(/^mailto:/, ""))
    .filter((email) => email.endsWith(`@${domain}`) || email.endsWith(`.${domain}`))
    .filter((email) => !SKIP.test(email) && !/\.(png|jpe?g|gif|svg|webp)$/.test(email))
  if (!found.length) return null
  const { first } = splitName(name)
  const own = first && found.find((email) => email.startsWith(`${first.toLowerCase()}@`) || email.startsWith(`${first.toLowerCase()}.`))
  const rank = (email: string) => {
    const index = PREFERRED.findIndex((word) => email.split("@")[0].startsWith(word))
    return index === -1 ? PREFERRED.length : index
  }
  const best = own || [...found].sort((a, b) => rank(a) - rank(b))[0]
  return { email: best, emailSource: "website" }
}

/** Finds an address for each person that doesn't have one yet. Returns the people with what was found. */
export async function findEmails(keys: EmailKeys, people: Person[], customers: Customer[]): Promise<Person[]> {
  const firecrawl = keys.firecrawl ? new Firecrawl({ apiKey: keys.firecrawl, apiUrl: process.env.FIRECRAWL_API_URL || undefined }) : null
  return Promise.all(people.map(async (person) => {
    if (person.email) return person
    const customer = customers.find((item) => item.id === person.customerId)
    const domain = hostOf(customer?.url ?? "")
    if (!customer || !domain) return { ...person, emailSource: "none" as const }
    const found = (firecrawl ? await fromDataLegion(firecrawl, domain, customer.name, person.name) : null)
      ?? (keys.hunter ? await fromHunter(keys.hunter, domain, person.name) : null)
      ?? (firecrawl ? await fromWebsite(firecrawl, customer.url, domain, person.name) : null)
    return found ? { ...person, ...found } : { ...person, emailSource: "none" as const }
  }))
}
