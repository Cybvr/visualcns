import Firecrawl from "firecrawl"
import type { DiscoveredTool, Document, SearchResultWeb } from "firecrawl"

import type { AiMeter } from "@/lib/server/ai-meter"
import { callTool, field, findTool, recordsOf } from "@/lib/server/alexandria"
import OpenAI from "openai"

import { markdownToHtml } from "@/lib/markdown"
import { hostOf, type Ad, type Article, type Audience, type CompetitorAd, type Competitors, type Customer, type Email, type FlowState, type FlowStep, type Person, type Research, type SocialPlan } from "@/lib/marketing-flow"

const MODEL = process.env.OPENAI_MODEL || "gpt-6-luna"

export type FlowKeys = { firecrawl: string; openai: string; hunter?: string; apollo?: string; meter?: AiMeter }

type Row = { title: string; url: string; snippet: string }

/** A business from Firecrawl's local business search (Alexandria). */
type LocalBusiness = { name: string; url: string; phone: string; address: string; category: string; rating?: number; reviews?: number }

const clip = (value: unknown, max: number) => (typeof value === "string" ? value : "").replace(/\s+/g, " ").trim().slice(0, max)
const str = (value: unknown, max = 600) => clip(value, max)
const strs = (value: unknown, count: number, max = 120) => (Array.isArray(value) ? value.map((item) => str(item, max)).filter(Boolean).slice(0, count) : [])
const id = () => Math.random().toString(36).slice(2, 10)

function normalizeUrl(url: string) {
  const value = url.trim()
  return value.startsWith("http") ? value : `https://${value}`
}

const SYSTEM = [
  "You help a business find and reach new customers.",
  "Write in plain, simple English. No marketing buzzwords, no hype, no em dashes.",
  "Only use names, companies, people and links that appear in the evidence you are given, unless told otherwise.",
].join(" ")

class Tools {
  firecrawl: Firecrawl
  openai: OpenAI
  hunter: string
  apollo: string
  meter?: AiMeter
  constructor(keys: FlowKeys) {
    this.firecrawl = new Firecrawl({ apiKey: keys.firecrawl, apiUrl: process.env.FIRECRAWL_API_URL || undefined })
    this.openai = new OpenAI({ apiKey: keys.openai, timeout: 100_000, maxRetries: 1 })
    this.hunter = keys.hunter || ""
    this.apollo = keys.apollo || ""
    this.meter = keys.meter
  }

  async scrape(url: string, max: number) {
    try {
      const doc = await this.firecrawl.scrape(url, { formats: ["markdown"], onlyMainContent: true, timeout: 45000 })
      return { url, title: clip(doc.metadata?.title, 200), text: clip(doc.markdown, max) }
    } catch {
      return { url, title: "", text: "" }
    }
  }

  async search(query: string, limit: number): Promise<Row[]> {
    try {
      const data = await this.firecrawl.search(query, { limit, sources: ["web"] })
      return (data.web ?? []).flatMap((entry) => {
        const doc = entry as Partial<SearchResultWeb & Document>
        const url = doc.url || doc.metadata?.sourceURL || doc.metadata?.url
        return url ? [{ title: clip(doc.title || doc.metadata?.title, 160), url, snippet: clip(doc.description || doc.metadata?.description, 300) }] : []
      })
    } catch {
      return []
    }
  }

  /** Local businesses (phone, website, rating, reviews) for "what" near "where". Empty when the tool isn't available. */
  async localSearch(what: string, where: string, limit = 10): Promise<LocalBusiness[]> {
    const tool = await findTool(
      this.firecrawl,
      "local business search: find businesses near a place with phone, website, opening hours and rating",
      (_tool, words) => /business|place/.test(words) && /local|nearby|near|place|map/.test(words) && /search|find|lookup/.test(words),
      { provider: process.env.FIRECRAWL_LOCAL_PROVIDER, capability: process.env.FIRECRAWL_LOCAL_CAPABILITY },
    )
    const options = tool && localOptions(tool, what, where, limit)
    if (!tool || !options) return []
    const data = await callTool(this.firecrawl, tool, options, "local search")
    return recordsOf(data).flatMap((record) => {
      const business = toBusiness(record)
      return business ? [business] : []
    }).slice(0, limit)
  }

  /** One model call with a strict JSON shape. */
  async ask<T>(name: string, schema: Record<string, unknown>, instructions: string, input: string): Promise<Partial<T>> {
    const response = await this.openai.responses.create({
      model: MODEL,
      instructions: `${SYSTEM}\n${instructions}`,
      input: [{ role: "user", content: input }] as any,
      text: { format: { type: "json_schema", name, strict: true, schema: schema as any } },
    })
    this.meter?.text(response)
    try {
      return JSON.parse(response.output_text || "{}") as Partial<T>
    } catch {
      return {}
    }
  }
}

// Local business search, from Firecrawl Alexandria (see lib/server/alexandria.ts).
/** Fills the tool's options from its contract. Null when a required option can't be filled. */
function localOptions(tool: DiscoveredTool, what: string, where: string, limit: number): Record<string, unknown> | null {
  const options = tool.options ?? []
  if (!options.length) return { query: `${what} in ${where}`, location: where, limit }
  const hasPlace = options.some((option) => /location|near|city|address|where|place|area|region/i.test(option.name))
  const out: Record<string, unknown> = {}
  for (const option of options) {
    const name = option.name
    if (/^(q|query|search|keyword|keywords|term|text|what)$|query|keyword|search_term/i.test(name)) out[name] = hasPlace ? what : `${what} in ${where}`
    else if (/location|near|city|address|where|place|area|region/i.test(name) && option.type === "string") out[name] = where
    else if (/limit|max|count|size|num/i.test(name) && /number|integer/.test(option.type)) out[name] = limit
  }
  const missing = options.some((option) => option.required && !(option.name in out))
  return missing ? null : out
}

const num = (value: unknown) => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number.parseFloat(value) : Number.NaN
  return Number.isFinite(n) ? n : undefined
}

function toBusiness(record: Record<string, unknown>): LocalBusiness | null {
  const name = clip(field(record, /^(name|title|business_?name|display_?name)$/i), 80)
  if (!name) return null
  const address = field(record, /^(address|formatted_?address|full_?address|location)$/i)
  const category = field(record, /^(category|categories|type|types|business_?type)$/i)
  return {
    name,
    url: clip(field(record, /^(website|url|site|web_?site|homepage)$/i), 300),
    phone: clip(field(record, /^(phone|phone_?number|telephone|international_?phone(_number)?|formatted_?phone(_number)?)$/i), 40),
    address: clip(typeof address === "string" ? address : "", 200),
    category: clip(Array.isArray(category) ? category.join(", ") : category, 80),
    rating: num(field(record, /^(rating|stars|average_?rating|review_?rating)$/i)),
    reviews: num(field(record, /^(review_?count|reviews_?count|user_?ratings_?total|total_?reviews|reviews|num_?reviews)$/i)),
  }
}

const localRow = (business: LocalBusiness): Row => ({
  title: business.name,
  url: business.url,
  snippet: [business.category, business.address, business.rating != null ? `rated ${business.rating}${business.reviews != null ? ` from ${business.reviews} reviews` : ""}` : "", business.phone ? `phone ${business.phone}` : ""].filter(Boolean).join(" | "),
})

const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "")

/** Competitors checked for the Google searches they rank for, one Moz call each (1 to 10 credits). */
const KEYWORD_CHECKS = 3

const mozFind = (tools: Tools, query: string, capability: RegExp, pin: string) =>
  findTool(tools.firecrawl, query, (tool, words) => /moz/.test(words) && capability.test(`${tool.capability} ${tool.name ?? ""}`.toLowerCase()), {
    provider: process.env[`FIRECRAWL_${pin}_PROVIDER`],
    capability: process.env[`FIRECRAWL_${pin}_CAPABILITY`],
  })

/** How strong each site is in Google (Moz Domain Authority), in one batch call. */
async function siteAuthority(tools: Tools, hosts: string[]): Promise<Record<string, number>> {
  if (!hosts.length) return {}
  const tool = await mozFind(tools, "Moz site metrics batch: domain authority for several websites at once", /batch/, "AUTHORITY")
  if (!tool) return {}
  const options: Record<string, unknown> = {}
  for (const option of tool.options ?? []) {
    if (/domain|site|url|target|host/i.test(option.name)) options[option.name] = /array|list|\[\]/i.test(option.type) || /s$/.test(option.name) ? hosts : hosts.join(",")
  }
  if (!Object.keys(options).length) options.targets = hosts
  if ((tool.options ?? []).some((option) => option.required && !(option.name in options))) return {}
  const data = await callTool(tools.firecrawl, tool, options, "Moz site metrics")
  const out: Record<string, number> = {}
  for (const record of recordsOf(data)) {
    const site = field(record, /^(site|domain|url|target|host|root_?domain|query)$/i)
    const score = num(field(record, /^(domain_?authority|da|authority)$/i))
    const host = typeof site === "string" ? hostOf(site.startsWith("http") ? site : `https://${site}`) : ""
    if (host && score != null && hosts.includes(host)) out[host] = Math.round(score)
  }
  return out
}

/** The Google searches a site gets found for (Moz ranking keywords), best first. */
async function rankingKeywords(tools: Tools, host: string): Promise<string[]> {
  const tool = await mozFind(tools, "Moz ranking keywords: the Google searches a website ranks for", /keyword/, "KEYWORDS")
  if (!tool) return []
  const options: Record<string, unknown> = {}
  const list = tool.options ?? []
  if (!list.length) options.target = host
  for (const option of list) {
    if (/domain|site|url|target|host/i.test(option.name)) options[option.name] = host
    else if (/limit|max|count|size|num/i.test(option.name) && /number|integer/.test(option.type)) options[option.name] = 10
  }
  if (list.some((option) => option.required && !(option.name in options))) return []
  const data = await callTool(tools.firecrawl, tool, options, "Moz ranking keywords")
  return recordsOf(data).flatMap((record) => {
    const keyword = clip(field(record, /^(keyword|query|term|search_?term|phrase)$/i), 60)
    return keyword ? [keyword.toLowerCase()] : []
  }).slice(0, 10)
}

/** Competitors checked for Meta ads in one run. Each check costs 5 to 10 Firecrawl credits. */
const AD_CHECKS = 3

/** Meta ads a company is running, from Adyntel through Firecrawl Alexandria. FIRECRAWL_ADS_PROVIDER and FIRECRAWL_ADS_CAPABILITY pin another tool. */
async function metaAds(tools: Tools, competitor: { name: string; url: string }): Promise<CompetitorAd[]> {
  const tool = await findTool(
    tools.firecrawl,
    "Adyntel Meta ads for a company: the Facebook and Instagram ads a company is running",
    (tool, words) => /adyntel/.test(words) && /meta|facebook/.test(words) && /compan|domain|advertiser|page/.test(words) && !/keyword/.test(tool.capability),
    { provider: process.env.FIRECRAWL_ADS_PROVIDER, capability: process.env.FIRECRAWL_ADS_CAPABILITY },
  )
  if (!tool) return []
  const domain = hostOf(competitor.url)
  const options: Record<string, unknown> = {}
  const list = tool.options ?? []
  if (!list.length) Object.assign(options, { company_domain: domain })
  for (const option of list) {
    const key = option.name
    if (/domain|url|website/i.test(key)) options[key] = domain
    else if (/company|name|advertiser|page|query|keyword|search/i.test(key) && option.type === "string") options[key] = competitor.name
    else if (/limit|max|count|size|num/i.test(key) && /number|integer/.test(option.type)) options[key] = 5
  }
  if (list.some((option) => option.required && !(option.name in options))) return []
  const data = await callTool(tools.firecrawl, tool, options, "Meta ads")
  const seen = new Set<string>()
  return recordsOf(data).flatMap((record) => {
    const body = field(record, /^(body|text|ad_?text|primary_?text|ad_?creative_?bodies?|ad_?copy|message|description|caption)$/i)
    const title = field(record, /^(headline|title|link_?title|ad_?creative_?link_?titles?|ad_?title)$/i)
    const link = field(record, /^(ad_?snapshot_?url|snapshot_?url|ad_?url|url|link|ad_?library_?url)$/i)
    const text = clip(Array.isArray(body) ? body[0] : body, 400)
    if (!text || seen.has(text)) return []
    seen.add(text)
    return [{ competitor: competitor.name, headline: clip(Array.isArray(title) ? title[0] : title, 120), text, url: clip(link, 400) }]
  }).slice(0, 3)
}

// Schema helpers.
const text = (description: string) => ({ type: "string", description })
const texts = (description: string) => ({ type: "array", items: { type: "string" }, description })
function object(properties: Record<string, unknown>) {
  return { type: "object", additionalProperties: false, properties, required: Object.keys(properties) }
}
const list = (properties: Record<string, unknown>, description: string) => ({ type: "array", description, items: object(properties) })

const rowsText = (rows: Row[]) => rows.map((row) => `- ${row.title} | ${row.url}\n  ${row.snippet}`).join("\n")

/** A run, with the goal of the campaign it belongs to. The goal lives on the campaign, not in the run. */
export type RunState = FlowState & { goal?: string }

function about(state: RunState) {
  const research = state.research
  let out = `BUSINESS: ${research?.name || ""}\nWebsite: ${state.website}\nWhat they do: ${research?.summary || ""}\nKeywords: ${[...(research?.keywords ?? []), ...(state.myKeywords ?? [])].join(", ")}\n`
  if (state.competitors) out += `Product: ${state.competitors.product}\nStrengths: ${state.competitors.points.join("; ")}\n`
  if (state.competitors?.keywords?.length) out += `Google searches competitors get found for: ${state.competitors.keywords.join(", ")}\n`
  if (state.goal) out += `Campaign goal: ${state.goal}\nChoose and write everything to help reach this goal.\n`
  return out
}

function audiencesText(audiences: Audience[]) {
  return audiences.map((item) => `[${item.id}] ${item.name}: ${item.offer} Pain: ${item.pain}. Criteria: ${item.criteria.join(", ")}`).join("\n")
}

async function runResearch(tools: Tools, state: RunState): Promise<Research> {
  const site = normalizeUrl(state.website)
  const host = hostOf(site)
  let links: string[] = []
  try {
    const map = await tools.firecrawl.map(site, { limit: 100 })
    links = (map.links ?? []).map((link) => link.url).filter((url) => hostOf(url) === host)
  } catch {
    links = []
  }
  const extra = ["about", "product", "service", "pricing", "solution"]
    .map((word) => links.find((link) => new URL(link).pathname.toLowerCase().includes(word)))
    .filter((link): link is string => Boolean(link))
    .filter((link, index, all) => all.indexOf(link) === index)
    .slice(0, 2)
  const pages = await Promise.all([tools.scrape(site, 6000), ...extra.map((url) => tools.scrape(url, 2000))])
  if (!pages.some((page) => page.text)) throw new Error("We couldn't read that website. Check the address and try again.")

  const raw = await tools.ask<{ name: string; summary: string; keywords: string[] }>(
    "research",
    object({
      name: text("The business name."),
      summary: text("Two plain sentences on what the business does and who for."),
      keywords: texts("Six to eight short keywords that describe what they offer."),
    }),
    "Read the website pages and describe the business.",
    pages.map((page) => `PAGE ${page.url}\n${page.title}\n${page.text}`).join("\n\n"),
  )
  return { name: str(raw.name, 120) || host, website: site, summary: str(raw.summary, 600), keywords: strs(raw.keywords, 8, 40) }
}

async function runCompetitors(tools: Tools, state: RunState): Promise<Competitors> {
  const plan = await tools.ask<{ product: string; points: string[]; searches: string[] }>(
    "product",
    object({
      product: text("A short name for what they sell, e.g. 'Payroll software for small shops'."),
      points: texts("Three short things that set them apart."),
      searches: texts("Three searches a buyer would type to find this kind of business."),
    }),
    "Describe the product and how buyers search for it.",
    about(state),
  )
  const searches = strs(plan.searches, 3, 80)
  const own = hostOf(state.website)
  const rows = (await Promise.all(searches.map((query) => tools.search(query, 8)))).flat().filter((row) => hostOf(row.url) !== own)
  const raw = await tools.ask<{ competitors: { name: string; url: string }[] }>(
    "competitors",
    object({ competitors: list({ name: text("Company name."), url: text("Its website URL, copied from the results.") }, "Up to twelve companies that offer something similar. Skip directories, lists and articles.") }),
    "Pick the real competitors from the search results.",
    `${about(state)}\nSEARCH RESULTS\n${rowsText(rows)}`,
  )
  const known = new Set(rows.map((row) => hostOf(row.url)))
  const seen = new Set<string>()
  const competitors = (raw.competitors ?? [])
    .map((item) => ({ name: str(item.name, 80), url: str(item.url, 300) }))
    .filter((item) => item.name && known.has(hostOf(item.url)) && !seen.has(hostOf(item.url)) && seen.add(hostOf(item.url)))
    .slice(0, 12)
  const [ads, authority, keywordLists] = await Promise.all([
    Promise.all(competitors.slice(0, AD_CHECKS).map((item) => metaAds(tools, item))).then((lists) => lists.flat()),
    siteAuthority(tools, [own, ...competitors.map((item) => hostOf(item.url))].filter(Boolean)),
    Promise.all(competitors.slice(0, KEYWORD_CHECKS).map((item) => rankingKeywords(tools, hostOf(item.url)))),
  ])
  const keywords = Array.from(new Set(keywordLists.flat())).slice(0, 15)
  return {
    product: str(plan.product, 120),
    points: strs(plan.points, 3, 160),
    searches,
    competitors,
    ...(ads.length ? { ads } : {}),
    ...(Object.keys(authority).length ? { authority } : {}),
    ...(keywords.length ? { keywords } : {}),
  }
}

async function runAudiences(tools: Tools, state: RunState): Promise<Audience[]> {
  const raw = await tools.ask<{ audiences: Omit<Audience, "id">[] }>(
    "audiences",
    object({
      audiences: list(
        {
          name: text("One short phrase describing the people, the way Facebook or Google ads target them: age, job, and a place or habit. E.g. '30 year old restaurant owners in Lagos' or '27 year old lawyers who follow tech news'. Under ten words."),
          offer: text("One sentence on what the business offers these people."),
          pain: text("The problem these people have, in under twelve words."),
          criteria: texts("Three short signs a company employs or is run by these people."),
        },
        "Four or five audiences to go after, best first.",
      ),
    }),
    "Suggest the audiences this business should reach, described as people the way ad platforms target them.",
    `${about(state)}\nCompetitors: ${(state.competitors?.competitors ?? []).map((item) => item.name).join(", ")}`,
  )
  return (raw.audiences ?? []).slice(0, 5).map((item) => ({
    id: id(),
    name: str(item.name, 80),
    offer: str(item.offer, 240),
    pain: str(item.pain, 120),
    criteria: strs(item.criteria, 3, 80),
    examples: [],
  }))
}

async function runCustomers(tools: Tools, state: RunState): Promise<Customer[]> {
  const audiences = state.audiences ?? []
  if (!audiences.length) throw new Error("Define audiences first.")
  const plan = await tools.ask<{ searches: { audienceId: string; query: string }[]; local: { audienceId: string; what: string; where: string }[] }>(
    "customer_searches",
    object({
      searches: list({ audienceId: text("The audience id in brackets."), query: text("A web search that finds companies in this group.") }, "Two searches for each audience."),
      local: list(
        {
          audienceId: text("The audience id in brackets."),
          what: text("The kind of local business, as you'd type it into a map, e.g. 'dental clinic' or 'restaurant'."),
          where: text("The city or area, e.g. 'Lagos, Nigeria'."),
        },
        "One map search for each audience made of local businesses in a named place, such as shops, clinics or restaurants. Leave it empty when no audience is local.",
      ),
    }),
    "Write web searches that turn up real companies matching each audience. Aim for company websites and startup directories, not articles about the topic. For audiences of local businesses, also write a map search.",
    `${about(state)}\nAUDIENCES\n${audiencesText(audiences)}`,
  )
  const searches = (plan.searches ?? []).filter((item) => audiences.some((a) => a.id === item.audienceId)).slice(0, 10)
  const localSearches = (plan.local ?? []).filter((item) => audiences.some((a) => a.id === item.audienceId) && str(item.what) && str(item.where)).slice(0, 5)
  const [results, localResults] = await Promise.all([
    Promise.all(searches.map(async (item) => ({ audienceId: item.audienceId, rows: await tools.search(str(item.query, 120), 10) }))),
    Promise.all(localSearches.map(async (item) => ({ audienceId: item.audienceId, businesses: await tools.localSearch(str(item.what, 80), str(item.where, 80), 10) }))),
  ])
  for (const item of localResults) if (item.businesses.length) results.push({ audienceId: item.audienceId, rows: item.businesses.map(localRow) })
  const local = localResults.flatMap((item) => item.businesses)
  const localFor = (name: string, url: string) => local.find((business) => (url && business.url && hostOf(business.url) === hostOf(url)) || nameKey(business.name) === nameKey(name))
  const own = hostOf(state.website)
  const competitorHosts = new Set((state.competitors?.competitors ?? []).map((item) => hostOf(item.url)))
  const evidence = results.map((item) => `AUDIENCE ${item.audienceId}\n${rowsText(item.rows)}`).join("\n\n")

  const raw = await tools.ask<{ customers: Omit<Customer, "id">[] }>(
    "customers",
    object({
      customers: list(
        {
          audienceId: text("The audience id."),
          name: text("Company name."),
          url: text("The company's own website, from the results, or empty if only its name appears."),
          description: text("One sentence on what the company does."),
          country: text("Two-letter country code if known, else empty."),
          industry: text("The company's industry in two or three words, e.g. 'Software Development'."),
        },
        "Up to eight real companies for each audience. Only companies named in the results. No directories, publishers or competitors of the business.",
      ),
    }),
    "Pick the companies that could buy from this business.",
    `${about(state)}\nAUDIENCES\n${audiencesText(audiences)}\n\nSEARCH RESULTS\n${evidence}`,
  )
  const seen = new Set<string>()
  const customers = (raw.customers ?? [])
    .filter((item) => audiences.some((a) => a.id === item.audienceId))
    .map((item) => {
      const name = str(item.name, 80)
      const url = str(item.url, 300)
      const business = localFor(name, url)
      return {
        id: id(),
        audienceId: item.audienceId,
        name,
        url: url || business?.url || "",
        description: str(item.description, 240),
        country: str(item.country, 2).toUpperCase(),
        industry: str(item.industry, 60),
        ...(business?.phone ? { phone: business.phone } : {}),
        ...(business?.address ? { address: business.address } : {}),
        ...(business?.rating != null ? { rating: business.rating } : {}),
        ...(business?.reviews != null ? { reviews: business.reviews } : {}),
      }
    })
    .filter((item) => {
      const key = hostOf(item.url) || item.name.toLowerCase()
      if (!item.name || seen.has(key) || hostOf(item.url) === own || competitorHosts.has(hostOf(item.url))) return false
      seen.add(key)
      return true
    })
    .slice(0, 24)
  if (!customers.length) throw new Error("No companies found.")
  return customers
}

const PEOPLE_LIMIT = 12

// Pages that tend to name the founder, CEO or leadership.
const TEAM_WORDS = ["team", "about", "leadership", "people", "management", "our-story", "founder", "company", "contact"]

/** Scrape a company's own site (home + its about/team pages) for named people. */
async function teamPages(tools: Tools, url: string): Promise<string> {
  const site = normalizeUrl(url)
  const host = hostOf(site)
  let links: string[] = []
  try {
    const map = await tools.firecrawl.map(site, { limit: 60 })
    links = (map.links ?? []).map((link) => link.url).filter((link) => hostOf(link) === host)
  } catch {
    links = []
  }
  const path = (link: string) => {
    try { return new URL(link).pathname.toLowerCase() } catch { return "" }
  }
  const picks = TEAM_WORDS
    .map((word) => links.find((link) => path(link).includes(word)))
    .filter((link): link is string => Boolean(link))
    .filter((link, index, all) => all.indexOf(link) === index)
    .slice(0, 3)
  const pages = await Promise.all([tools.scrape(site, 3000), ...picks.map((link) => tools.scrape(link, 2500))])
  return pages.map((page) => page.text).filter(Boolean).join("\n").slice(0, 8000)
}

const ROLE = /founder|ceo|chief exec|owner|president|head of marketing|cmo|\bmarketing\b|managing director|\bdirector\b/i
// A contact from a people database: a real name and title, maybe a LinkedIn and email.
type DbPerson = { name: string; title: string; linkedin?: string; email?: string; emailSource?: "apollo" | "hunter" }

/** Apollo people search: decision makers at a company domain, with titles and LinkedIn. No email (that needs enrichment). */
async function apolloPeople(key: string, domain: string): Promise<DbPerson[]> {
  if (!key || !domain) return []
  try {
    const response = await fetch("https://api.apollo.io/api/v1/mixed_people/api_search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "x-api-key": key },
      body: JSON.stringify({
        q_organization_domains_list: [domain],
        person_seniorities: ["owner", "founder", "c_suite", "partner", "vp", "head", "director"],
        page: 1,
        per_page: 10,
      }),
      signal: AbortSignal.timeout(20000),
    })
    // 403 on accounts without people-endpoint access, and anything else: just fall through to the next source.
    if (!response.ok) return []
    const body = (await response.json()) as { people?: { name?: string | null; title?: string | null; linkedin_url?: string | null; email?: string | null }[] }
    return (body.people ?? []).flatMap((entry) => {
      const name = clip(entry.name, 80)
      // Apollo returns locked emails as "email_not_unlocked@domain.com"; keep only a real one.
      const email = entry.email && !/email_not_unlocked/i.test(entry.email) ? entry.email.trim().toLowerCase() : undefined
      return name ? [{ name, title: clip(entry.title, 120), linkedin: clip(entry.linkedin_url, 300), ...(email ? { email, emailSource: "apollo" as const } : {}) }] : []
    })
  } catch {
    return []
  }
}

/** Hunter domain search: real people with names and titles for a company domain. Cheap, keyed. */
async function hunterPeople(key: string, domain: string): Promise<DbPerson[]> {
  if (!key || !domain) return []
  const params = new URLSearchParams({ domain, api_key: key, limit: "10", type: "personal" })
  try {
    const response = await fetch(`https://api.hunter.io/v2/domain-search?${params}`, { signal: AbortSignal.timeout(20000) })
    if (!response.ok) return []
    const body = (await response.json()) as { data?: { emails?: { value?: string; first_name?: string | null; last_name?: string | null; position?: string | null; department?: string | null }[] } }
    return (body.data?.emails ?? []).flatMap((entry) => {
      const name = [entry.first_name, entry.last_name].filter(Boolean).join(" ").trim()
      const email = entry.value?.trim().toLowerCase() || undefined
      return name ? [{ name, title: clip(entry.position || entry.department, 120), ...(email ? { email, emailSource: "hunter" as const } : {}) }] : []
    })
  } catch {
    return []
  }
}

/** The person most likely to decide: a founder/CEO/owner/marketing lead, else the first. */
function pickDb(people: DbPerson[]): DbPerson | null {
  return people.find((person) => ROLE.test(person.title)) ?? people[0] ?? null
}

async function runPeople(tools: Tools, state: RunState): Promise<Person[]> {
  const customers = (state.customers ?? []).slice(0, PEOPLE_LIMIT)
  if (!customers.length) throw new Error("No companies found.")
  // Primary source: a people database keyed by the company's domain returns the
  // real decision makers with titles. Try Apollo first, then Hunter; whichever
  // returns a person wins, and a source that's off or empty is simply skipped.
  const viaDb = (tools.apollo || tools.hunter)
    ? await Promise.all(customers.map(async (customer) => {
        const domain = hostOf(customer.url)
        const pick = pickDb(await apolloPeople(tools.apollo, domain)) ?? pickDb(await hunterPeople(tools.hunter, domain))
        return pick?.name
          ? { id: id(), customerId: customer.id, name: pick.name, title: pick.title, company: customer.name, linkedin: pick.linkedin || "", ...(pick.email ? { email: pick.email, emailSource: pick.emailSource } : {}) }
          : null
      }))
    : []
  const people: Person[] = viaDb.flatMap((person) => (person ? [person] : []))

  // Fallback for companies the database couldn't place: read the web and the
  // company's own about/team pages, then let the model name the person.
  const missing = customers.filter((customer) => !people.some((person) => person.customerId === customer.id))
  if (missing.length) {
    const results = await Promise.all(missing.map(async (customer) => {
      const [web, linkedin, pageText] = await Promise.all([
        tools.search(`"${customer.name}" (CEO OR founder OR owner OR "head of marketing" OR CMO)`, 5),
        tools.search(`site:linkedin.com/in "${customer.name}" (founder OR CEO OR "head of marketing")`, 4),
        customer.url ? teamPages(tools, customer.url) : Promise.resolve(""),
      ])
      return { customer, rows: [...web, ...linkedin], pageText }
    }))
    const evidence = results.map(({ customer, rows, pageText }) => `COMPANY [${customer.id}] ${customer.name} ${customer.url}\n${rowsText(rows)}${pageText ? `\nSITE:\n${pageText}` : ""}`).join("\n\n")
    const raw = await tools.ask<{ people: Omit<Person, "id">[] }>(
      "people",
      object({
        people: list(
          {
            customerId: text("The company id in brackets."),
            name: text("The person's full name, exactly as written in the evidence."),
            title: text("Their job title."),
            company: text("The company name."),
            linkedin: text("Their LinkedIn URL copied from the evidence, or an empty string if none is shown."),
          },
          "At most one person per company: the founder, CEO, owner or head of marketing. Use only a name that appears in that company's evidence. Skip a company when no real person is shown.",
        ),
      }),
      "Find the person at each company who decides on buying this kind of service. Prefer a named founder, CEO, owner or marketing lead from the company's own site or a clear search result.",
      `${about(state)}\n${evidence}`,
    )
    const known = new Set(results.flatMap(({ rows }) => rows.map((row) => row.url)))
    const evidenceText = results.flatMap(({ rows, pageText }) => [...rows.map((row) => `${row.title} ${row.snippet} ${row.url}`), pageText]).join(" ").toLowerCase()
    const seen = new Set<string>()
    for (const item of raw.people ?? []) {
      const name = str(item.name, 80).trim()
      const linkedin = str(item.linkedin, 300)
      const grounded = (linkedin && known.has(linkedin)) || (name.length > 2 && evidenceText.includes(name.toLowerCase()))
      if (!name || !grounded || !missing.some((c) => c.id === item.customerId) || seen.has(item.customerId)) continue
      seen.add(item.customerId)
      people.push({ id: id(), customerId: item.customerId, name, title: str(item.title, 120), company: str(item.company, 80), linkedin })
    }
  }

  // Finding no one isn't a failure: the companies are still worth keeping, so
  // return what we have (possibly empty). The customers step only fails when it
  // finds no companies at all.
  return people
}

const EMAIL_LIMIT = 3

async function runEmails(tools: Tools, state: RunState): Promise<Email[]> {
  // Three emails: the first three decision makers.
  const people = (state.people ?? []).slice(0, EMAIL_LIMIT)
  if (!people.length) return runDraftEmails(tools, state)
  const lines = people.map((person) => {
    const customer = state.customers?.find((c) => c.id === person.customerId)
    const audience = state.audiences?.find((a) => a.id === customer?.audienceId)
    return `[${person.id}] ${person.name}, ${person.title} at ${person.company}. Company: ${customer?.description || ""} (${customer?.url || ""}). Audience: ${audience?.name || ""}, pain: ${audience?.pain || ""}`
  })
  const raw = await tools.ask<{ emails: Omit<Email, "id">[] }>(
    "emails",
    object({
      emails: list(
        {
          personId: text("The person id in brackets."),
          subject: text("Two or three plain words."),
          body: text("The email. Greeting with their first name, one line about their company, one line on how the business helps, a small low-effort offer, then 'Best,' and the business name. Under 110 words. Paragraphs separated by blank lines."),
        },
        "One email for each person, three at most.",
      ),
    }),
    "Write a short first email to each person. Make it about them, not about the sender. No flattery, no buzzwords.",
    `${about(state)}\nPEOPLE\n${lines.join("\n")}`,
  )
  const seen = new Set<string>()
  return (raw.emails ?? [])
    .filter((item) => people.some((p) => p.id === item.personId) && !seen.has(item.personId) && seen.add(item.personId))
    .map((item) => ({ id: id(), personId: item.personId, subject: str(item.subject, 80), body: (typeof item.body === "string" ? item.body : "").trim().slice(0, 2000) }))
}

/** With no decision makers, one draft per audience, for the company to address itself. */
async function runDraftEmails(tools: Tools, state: RunState): Promise<Email[]> {
  const audiences = (state.audiences ?? []).slice(0, EMAIL_LIMIT)
  if (!audiences.length) throw new Error("Define audiences first.")
  const raw = await tools.ask<{ emails: { audienceId: string; subject: string; body: string }[] }>(
    "emails",
    object({
      emails: list(
        {
          audienceId: text("The audience id in brackets."),
          subject: text("Two or three plain words."),
          body: text("The email. Start with 'Hi [Name],', one line on a problem these people have, one line on how the business helps, a small low-effort offer, then 'Best,' and the business name. Under 110 words. Paragraphs separated by blank lines."),
        },
        "One email for each audience, three at most.",
      ),
    }),
    "Write a short first email to someone in each audience. Make it about them, not about the sender. No flattery, no buzzwords.",
    `${about(state)}\nAUDIENCES\n${audiencesText(audiences)}`,
  )
  const seen = new Set<string>()
  return (raw.emails ?? [])
    .filter((item) => audiences.some((a) => a.id === item.audienceId) && !seen.has(item.audienceId) && seen.add(item.audienceId))
    .map((item) => ({ id: id(), personId: "", audienceId: item.audienceId, subject: str(item.subject, 80), body: (typeof item.body === "string" ? item.body : "").trim().slice(0, 2000) }))
}

async function runSocial(tools: Tools, state: RunState): Promise<SocialPlan> {
  const raw = await tools.ask<{ posts: { title: string; text: string }[] }>(
    "social",
    object({ posts: list({ title: text("What the post is about, in a few words."), text: text("The post, under 90 words, ready to publish.") }, "Three posts.") }),
    "Write social posts that the people in these audiences would find useful. Teach something or show proof. No hashtag walls.",
    `${about(state)}\nAUDIENCES\n${audiencesText(state.audiences ?? [])}`,
  )
  return { posts: (raw.posts ?? []).slice(0, 3).map((item) => ({ id: id(), title: str(item.title, 80), text: (typeof item.text === "string" ? item.text : "").trim().slice(0, 1200) })) }
}

function competitorAds(state: FlowState) {
  const ads = state.competitors?.ads ?? []
  return ads.length ? `\n\nCOMPETITOR META ADS\n${ads.map((ad) => `- ${ad.competitor}: ${ad.headline ? `${ad.headline}. ` : ""}${ad.text}`).join("\n")}` : ""
}

async function runAds(tools: Tools, state: RunState): Promise<Ad[]> {
  const audiences = state.audiences ?? []
  const raw = await tools.ask<{ ads: Omit<Ad, "id">[] }>(
    "ads",
    object({
      ads: list(
        {
          audienceId: text("The audience id in brackets."),
          headline: text("Under eight words."),
          text: text("Intro text above the ad, under 40 words."),
          cta: { type: "string", enum: ["Learn more", "Book now", "Contact us", "Get quote", "Shop now", "Sign up", "Download"] },
          jobTitles: texts("Three to five job titles to target."),
        },
        "One ad for each audience.",
      ),
    }),
    "Write one ad per audience. Speak to the audience's pain. If competitor ads are shown, say something they don't and never copy their words.",
    `${about(state)}\nAUDIENCES\n${audiencesText(audiences)}${competitorAds(state)}`,
  )
  const seen = new Set<string>()
  return (raw.ads ?? [])
    .filter((item) => audiences.some((a) => a.id === item.audienceId) && !seen.has(item.audienceId) && seen.add(item.audienceId))
    .map((item) => ({ id: id(), audienceId: item.audienceId, headline: str(item.headline, 80), text: str(item.text, 300), cta: str(item.cta, 20) || "Learn more", jobTitles: strs(item.jobTitles, 5, 60) }))
}

const ARTICLE_LIMIT = 3

/** Article drafts for the Library, each answering something these people would search for. */
export async function writeArticles(keys: FlowKeys, state: RunState, existing: string[]): Promise<Pick<Article, "title" | "body" | "keyword">[]> {
  const raw = await new Tools(keys).ask<{ articles: { title: string; keyword: string; body: string }[] }>(
    "articles",
    object({
      articles: list(
        {
          title: text("A plain, specific title, under 70 characters."),
          keyword: text("The search it answers, from the keywords where one fits."),
          body: text("The article in Markdown, 500 to 800 words. Short paragraphs, '## ' headings, lists only where they help. Don't repeat the title at the top."),
        },
        "Three articles, each on a different question.",
      ),
    }),
    "Write blog articles for this business's website. Each answers one real question these audiences would search for, and is useful even to someone who never buys. Mention the business once, near the end. Never make up statistics, quotes, customers, prices or results. Don't repeat an article they already have.",
    `${about(state)}\nAUDIENCES\n${audiencesText(state.audiences ?? [])}${existing.length ? `\n\nARTICLES THEY ALREADY HAVE\n${existing.map((title) => `- ${title}`).join("\n")}` : ""}`,
  )
  const articles = (raw.articles ?? [])
    .map((item) => ({ title: str(item.title, 120), keyword: str(item.keyword, 80), body: markdownToHtml((typeof item.body === "string" ? item.body : "").trim().slice(0, 20000)) }))
    .filter((item) => item.title && item.body)
    .slice(0, ARTICLE_LIMIT)
  if (!articles.length) throw new Error("The model returned no articles.")
  return articles
}

/** Articles are saved as they are written, so the route runs that step itself. */
type RunnerStep = Exclude<FlowStep, "articles">

const RUNNERS: { [K in RunnerStep]: (tools: Tools, state: RunState) => Promise<NonNullable<FlowState[K]>> } = {
  research: runResearch,
  competitors: runCompetitors,
  audiences: runAudiences,
  customers: runCustomers,
  emails: runEmails,
  social: runSocial,
  ads: runAds,
}

/** Runs one step on what the earlier steps found. */
export async function runFlowStep<K extends RunnerStep>(keys: FlowKeys, step: K, state: RunState): Promise<NonNullable<FlowState[K]>> {
  return RUNNERS[step](new Tools(keys), state)
}

/**
 * The decision makers for the customers in `state`, found with Hunter (real
 * people and emails) and the web/AI as fallback. Runs right after the customers
 * step, so finding customers and who decides is one move for the company.
 */
export async function runDecisionMakers(keys: FlowKeys, state: RunState): Promise<Person[]> {
  return runPeople(new Tools(keys), state)
}
