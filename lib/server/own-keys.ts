import Firecrawl from "firecrawl"
import OpenAI from "openai"

import { adminServices } from "@/lib/firebase-admin"
import { OWN_TOOL_KEYS, OWN_TOOLS, type OwnTool } from "@/lib/own-keys"
import { decryptSecret, getPlatformSecret, setCompanySecret } from "@/lib/server/platform-secrets"
import { hasEnterprisePlan } from "@/lib/subscription"

/*
 * An Enterprise company's own OpenAI, Exa, Firecrawl and Parallel keys, kept encrypted
 * in companySecrets/{companyId}. OpenAI and Firecrawl fall back to VisualCNS's keys when
 * there isn't one; Exa and Parallel only work with the company's own. A saved key is
 * left alone, but not used, while the company isn't on an Enterprise plan.
 */

const SECRET: Record<OwnTool, string> = { openai: "OWN_OPENAI_API_KEY", exa: "OWN_EXA_API_KEY", firecrawl: "OWN_FIRECRAWL_API_KEY", parallel: "OWN_PARALLEL_API_KEY" }
const MODEL = process.env.OPENAI_MODEL || "gpt-6-luna"

export type OwnKeys = Partial<Record<OwnTool, string>>

/** Every key the company has saved, and whether its plan lets them be used. */
export async function readOwnKeys(companyId: string): Promise<{ enterprise: boolean; keys: OwnKeys }> {
  const { db } = adminServices()
  const [billing, secrets] = await Promise.all([
    db.collection("visitorBilling").doc(companyId).get(),
    db.collection("companySecrets").doc(companyId).get(),
  ])
  const keys: OwnKeys = {}
  for (const tool of OWN_TOOL_KEYS) {
    const stored = secrets.data()?.[SECRET[tool]]
    const key = typeof stored === "string" ? decryptSecret(stored) : ""
    if (key) keys[tool] = key
  }
  return { enterprise: hasEnterprisePlan(billing.data() as Parameters<typeof hasEnterprisePlan>[0]), keys }
}

/** The company's own keys that Gaia should use now. Empty when it has none, or isn't on Enterprise. */
export async function ownKeysInUse(companyId: string): Promise<OwnKeys> {
  if (!companyId) return {}
  const { enterprise, keys } = await readOwnKeys(companyId)
  return enterprise ? keys : {}
}

/** The OpenAI and Firecrawl keys to work for this company with: its own first, then VisualCNS's. */
export async function aiKeysFor(companyId: string): Promise<{ openai: string; firecrawl: string; own: OwnKeys }> {
  const own = await ownKeysInUse(companyId)
  const [openai, firecrawl] = await Promise.all([
    own.openai || getPlatformSecret("OPENAI_API_KEY", process.env.OPENAI_API_KEY || ""),
    own.firecrawl || getPlatformSecret("FIRECRAWL_API_KEY", process.env.FIRECRAWL_API_KEY || ""),
  ])
  return { openai, firecrawl, own }
}

export function saveOwnKey(companyId: string, tool: OwnTool, key: string) {
  return setCompanySecret(companyId, SECRET[tool], key)
}

/** An HTTP status from a refused call, wherever the client library keeps it. */
function statusOf(error: unknown) {
  const status = (error as { status?: unknown; statusCode?: unknown } | null)?.status ?? (error as { statusCode?: unknown } | null)?.statusCode
  return typeof status === "number" ? status : 0
}

function problemFor(tool: OwnTool, status: number, message = "") {
  const { name } = OWN_TOOLS[tool]
  if (status === 402 || /quota|no credits|out of credits|billing/i.test(message)) return `Your ${name} account is out of credit.`
  if (status === 401 || status === 403) return `${name} didn't accept the key.`
  if (status === 429) return `${name} is limiting your account right now. Try again in a minute.`
  if (tool === "openai" && status === 404) return "This OpenAI account can't use the AI model Gaia runs on."
  return `Couldn't check the key with ${name}. Try again.`
}

/** Tries a key with its own service. Returns what's wrong in plain words, or "" when it works. */
export async function checkOwnKey(tool: OwnTool, key: string): Promise<string> {
  try {
    if (tool === "openai") {
      // A tiny real reply, because listing models works even when the account has no credit.
      await new OpenAI({ apiKey: key, timeout: 30_000, maxRetries: 0 }).responses.create({ model: MODEL, input: "Reply with OK.", max_output_tokens: 16 })
    } else if (tool === "firecrawl") {
      const usage = await new Firecrawl({ apiKey: key }).getCreditUsage()
      if (usage.remainingCredits <= 0) return problemFor(tool, 402)
    } else if (tool === "exa") {
      await exa(key, { query: "VisualCNS", numResults: 1 })
    } else {
      // Asks for a run that doesn't exist: a good key gets "not found", a bad one is refused. Costs nothing.
      await parallel(key, "/v1/tasks/runs/trun_check").catch((error) => {
        if (![400, 404, 422].includes(statusOf(error))) throw error
      })
    }
    return ""
  } catch (error) {
    return problemFor(tool, statusOf(error), error instanceof Error ? error.message : "")
  }
}

/** After something failed: which of the company's own keys is to blame, or "" if none is. */
export async function ownKeyProblem(own: OwnKeys, tools: OwnTool[] = ["openai", "firecrawl"]): Promise<string> {
  const problems = await Promise.all(tools.map(async (tool) => (own[tool] ? checkOwnKey(tool, own[tool]) : "")))
  const problem = problems.find((item) => item && !item.startsWith("Couldn't check"))
  return problem ? `${problem} Check it in Plugins.` : ""
}

class ServiceError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

async function call(name: string, url: string, key: string, body?: unknown, timeout = 30_000) {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "x-api-key": key, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
  })
  if (!response.ok) throw new ServiceError(`${name} ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`, response.status)
  return (await response.json()) as Record<string, any>
}

const exa = (key: string, body: Record<string, unknown>) => call("Exa", "https://api.exa.ai/search", key, body)
const parallel = (key: string, path: string, body?: unknown) => call("Parallel", `https://api.parallel.ai${path}`, key, body)

/** Runs one of the tools, turning a refused key into words Gaia can pass on. */
async function using<T>(tool: OwnTool, work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    console.error(`${OWN_TOOLS[tool].name} failed`, error)
    const status = statusOf(error)
    if ([401, 402, 403, 429].includes(status)) throw new Error(`${problemFor(tool, status)}${status === 429 ? "" : " A company admin can check it in Plugins."}`)
    throw new Error(`${OWN_TOOLS[tool].name} couldn't finish that.`)
  }
}

const clip = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "")

/** Companies, people or pages that match a description, from Exa. */
export function findWithExa(key: string, query: string, kind: string, limit: number) {
  return using("exa", async () => {
    const data = await exa(key, {
      query,
      type: "auto",
      numResults: Math.min(Math.max(Math.round(limit) || 10, 1), 50),
      ...(kind === "company" || kind === "people" || kind === "news" ? { category: kind } : {}),
      contents: { highlights: true },
    })
    const rows = Array.isArray(data.results) ? (data.results as Record<string, unknown>[]) : []
    return rows.map((row) => ({
      title: clip(row.title, 200),
      url: clip(row.url, 500),
      date: clip(row.publishedDate, 30) || undefined,
      about: Array.isArray(row.highlights) ? clip(row.highlights.join(" … "), 600) : "",
    }))
  })
}

/** One public page as text, from Firecrawl. */
export async function readWithFirecrawl(key: string, address: string) {
  const url = /^https?:\/\//i.test(address) ? address : `https://${address}`
  if (!URL.canParse(url)) throw new Error("That isn't a web address.")
  return using("firecrawl", async () => {
    const page = await new Firecrawl({ apiKey: key }).scrape(url, { formats: ["markdown"], onlyMainContent: true, timeout: 45_000 })
    return { url, title: clip(page.metadata?.title, 200), text: clip(page.markdown, 20_000) }
  })
}

const RESEARCH_WAIT_MS = 90_000

/**
 * A researched answer with its sources, from Parallel. It can take minutes, so after a
 * while this hands back the run's id, and calling again with it picks up the answer.
 */
export function researchWithParallel(key: string, question: string, runId = "", wait = RESEARCH_WAIT_MS, pause = 4_000) {
  if (runId && !/^[\w-]{1,100}$/.test(runId)) throw new Error("That research run doesn't exist.")
  return using("parallel", async () => {
    const id = runId || clip((await parallel(key, "/v1/tasks/runs", {
      input: question,
      processor: "base",
      task_spec: { output_schema: { type: "text", description: "A clear report in plain words that answers the question, with the facts and figures that matter." } },
    })).run_id, 100)
    const until = Date.now() + wait
    for (;;) {
      const { status } = await parallel(key, `/v1/tasks/runs/${id}`)
      if (status === "completed") break
      if (status === "failed" || status === "cancelled" || status === "action_required") throw new Error(`Parallel run ${status}`)
      if (Date.now() >= until) return { finished: false as const, runId: id }
      await new Promise((resolve) => setTimeout(resolve, pause))
    }
    const { output } = await parallel(key, `/v1/tasks/runs/${id}/result`)
    const basis = Array.isArray(output?.basis) ? (output.basis as { citations?: { url?: string; title?: string }[] }[]) : []
    const sources = new Map(basis.flatMap((item) => item.citations ?? []).flatMap((item) => (item.url ? [[item.url, clip(item.title, 200)] as const] : [])))
    return {
      finished: true as const,
      report: clip(typeof output?.content === "string" ? output.content : JSON.stringify(output?.content ?? ""), 20_000),
      sources: [...sources].slice(0, 20).map(([url, title]) => ({ url, title })),
    }
  })
}
