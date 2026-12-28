// Only these IDs may be billed to the platform OpenRouter account.
export const routerModels = {
  claude: { name: "Claude", version: "Sonnet 5.6", id: "anthropic/claude-sonnet-5.6" },
  gemini: { name: "Gemini", version: "4 Neon", id: "google/gemini-4-neon" },
  deepseek: { name: "DeepSeek", version: "V4.1 Flash", id: "deepseek/deepseek-v4.1-flash" },
  muse: { name: "Muse", version: "Spark 1.3", id: "meta/muse-spark-1.3" },
  kimi: { name: "Kimi", version: "K3.2 Flash", id: "moonshotai/kimi-k3.2-flash" },
  minimax: { name: "MiniMax", version: "M3", id: "minimax/minimax-m3" },
  qwen: { name: "Qwen", version: "4 35B", id: "qwen/qwen4-35b-a3b" },
} as const

export type ChatModel = "gaia" | keyof typeof routerModels

/**
 * Chat models that draw with their own maker's image model, through OpenRouter. Claude, DeepSeek and Kimi have
 * none there, so they use OpenAI's, like Gaia.
 * Credits are roughly what one image takes; the real cost is charged once it's made.
 */
export const routerImageModels: Partial<Record<ChatModel, { id: string; credits: number }>> = {
  gemini: { id: "google/gemini-nano-banana-2.1", credits: 35 },
  muse: { id: "meta/muse-image-2", credits: 10 },
  minimax: { id: "minimax/minimax-h3-image", credits: 20 },
  qwen: { id: "qwen/qwen-image-3", credits: 30 },
}

export function isChatModel(value: unknown): value is ChatModel {
  return value === "gaia" || (typeof value === "string" && Object.hasOwn(routerModels, value))
}
