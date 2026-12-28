// Only these IDs may be billed to the platform OpenRouter account.
export const routerModels = {
  claude: { name: "Claude", version: "Sonnet 5.6", id: "anthropic/claude-sonnet-5.6" },
  gemini: { name: "Gemini", version: "4 Neon", id: "google/gemini-4-neon" },
  deepseek: { name: "DeepSeek", version: "V4.1 Flash", id: "deepseek/deepseek-v4.1-flash" },
  muse: { name: "Muse", version: "Spark 1.3", id: "meta/muse-spark-1.3" },
} as const

export type ChatModel = "gaia" | keyof typeof routerModels

export function isChatModel(value: unknown): value is ChatModel {
  return value === "gaia" || (typeof value === "string" && Object.hasOwn(routerModels, value))
}
