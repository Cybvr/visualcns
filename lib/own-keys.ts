/** The tools an Enterprise company can run Gaia on with its own account. Connected from Plugins. */
export const OWN_TOOLS = {
  openai: { name: "OpenAI", detail: "Run Gaia on your own OpenAI account", keyPage: "https://platform.openai.com/api-keys", without: "Gaia goes back to VisualCNS's OpenAI account." },
  exa: { name: "Exa", detail: "Let Gaia find companies and people", keyPage: "https://dashboard.exa.ai/api-keys", without: "Gaia stops searching with Exa." },
  firecrawl: { name: "Firecrawl", detail: "Let Gaia read public websites", keyPage: "https://www.firecrawl.dev/app/api-keys", without: "Marketing goes back to VisualCNS's Firecrawl account, and Gaia stops opening web pages in the chat." },
  parallel: { name: "Parallel", detail: "Let Gaia do deep research", keyPage: "https://platform.parallel.ai", without: "Gaia stops doing deep research with Parallel." },
} as const

export type OwnTool = keyof typeof OWN_TOOLS
export const OWN_TOOL_KEYS = Object.keys(OWN_TOOLS) as OwnTool[]

export function isOwnTool(value: unknown): value is OwnTool {
  return typeof value === "string" && Object.hasOwn(OWN_TOOLS, value)
}

/** What the Plugins page is told about each tool. The key itself never leaves the server. */
export type OwnKeysStatus = {
  canManage: boolean
  enterprise: boolean
  /** The last four characters of each saved key. */
  saved: Partial<Record<OwnTool, string>>
}
