import type Firecrawl from "firecrawl"
import type { DiscoveredTool } from "firecrawl"

/*
 * Firecrawl Alexandria: Firecrawl's catalogue of data tools (local business
 * search, email finders and more), paid for with the Firecrawl key. A tool is
 * found by searching the catalogue once per server process, so a renamed tool
 * still works; an env pair can pin a specific provider and capability.
 */

type Pin = { provider?: string; capability?: string }

const cache = new Map<string, Promise<DiscoveredTool | null>>()

/** The first catalogue tool for `query` that `match` accepts, or the pinned one. */
export function findTool(firecrawl: Firecrawl, query: string, match: (tool: DiscoveredTool, words: string) => boolean, pin: Pin = {}): Promise<DiscoveredTool | null> {
  const key = `${query}|${pin.provider ?? ""}|${pin.capability ?? ""}`
  let found = cache.get(key)
  if (!found) {
    found = lookup(firecrawl, query, match, pin).then((tool) => {
      if (!tool) cache.delete(key) // try again on a later run
      return tool
    })
    cache.set(key, found)
  }
  return found
}

async function lookup(firecrawl: Firecrawl, query: string, match: (tool: DiscoveredTool, words: string) => boolean, pin: Pin): Promise<DiscoveredTool | null> {
  const pinned = pin.provider && pin.capability ? { provider: pin.provider, capability: pin.capability, description: "", options: [] } : null
  try {
    const data = await firecrawl.search(query, { sources: ["alexandria"], toolDetail: "full", limit: 5 })
    const tools = data.tools ?? []
    if (pinned) return tools.find((tool) => tool.provider === pinned.provider && tool.capability === pinned.capability) ?? pinned
    return tools.find((tool) => match(tool, `${tool.provider} ${tool.name ?? ""} ${tool.capability} ${tool.description} ${tool.whenToUse ?? ""}`.toLowerCase())) ?? null
  } catch (error) {
    console.warn(`[alexandria] couldn't find a tool for "${query}":`, error instanceof Error ? error.message : error)
    return pinned
  }
}

/** Runs a tool. The result's data, or null on any failure (logged, with the terms link when one is needed). */
export async function callTool(firecrawl: Firecrawl, tool: DiscoveredTool, options: Record<string, unknown>, label: string): Promise<unknown> {
  try {
    const result = await firecrawl.scrape({ alexandria: { provider: tool.provider, capability: tool.capability, options }, timeout: 45000 })
    const item = result.alexandria[0]
    if (!item || item.error) {
      if (item?.error) console.warn(`[alexandria] ${label}:`, item.error.code, item.error.message)
      return null
    }
    return item.data
  } catch (error) {
    // A provider whose data terms aren't accepted yet answers 403 with a link to the page where an admin accepts them.
    const action = (error as { requiresAction?: { url?: string } } | null)?.requiresAction
    if (action?.url) console.warn(`[alexandria] ${label} needs Firecrawl's data terms accepted by an admin: ${action.url}`)
    else console.warn(`[alexandria] ${label} failed:`, error instanceof Error ? error.message : error)
    return null
  }
}

/** The list of records in a tool result, wherever it sits. */
export function recordsOf(data: unknown): Record<string, unknown>[] {
  const isRecords = (value: unknown): value is Record<string, unknown>[] => Array.isArray(value) && value.some((item) => item && typeof item === "object")
  if (isRecords(data)) return data
  if (data && typeof data === "object") {
    for (const value of Object.values(data)) if (isRecords(value)) return value
    for (const value of Object.values(data)) {
      if (value && typeof value === "object") for (const inner of Object.values(value)) if (isRecords(inner)) return inner
    }
  }
  return []
}

/** The first field whose name matches, looking one level down too. */
export function field(record: Record<string, unknown>, pattern: RegExp): unknown {
  for (const [key, value] of Object.entries(record)) if (pattern.test(key) && value != null && value !== "") return value
  for (const value of Object.values(record)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, inner] of Object.entries(value)) if (pattern.test(key) && inner != null && inner !== "") return inner
    }
  }
  return undefined
}
