// Only these IDs may be billed to the platform OpenRouter account.
export const routerModels = {
  claude: { name: "Claude", version: "Haiku 5.5", id: "anthropic/claude-haiku-5.5" },
  gemini: { name: "Gemini", version: "3.5 Flash", id: "google/gemini-3.5-flash" },
  deepseek: { name: "DeepSeek", version: "V4.1 Flash", id: "deepseek/deepseek-v4.1-flash" },
  muse: { name: "Muse", version: "Spark 1.3", id: "meta/muse-spark-1.3" },
} as const

export type ChatModel = "gaia" | keyof typeof routerModels

export function isChatModel(value: unknown): value is ChatModel {
  return value === "gaia" || (typeof value === "string" && Object.hasOwn(routerModels, value))
}
