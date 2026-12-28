/** The AIs a person can run their own Gaia chats on, with their own account. Connected from Plugins. */
export const MY_AIS = {
  openai: { name: "OpenAI", keyPage: "https://platform.openai.com/api-keys" },
  claude: { name: "Claude", keyPage: "https://platform.claude.com/settings/keys" },
  gemini: { name: "Gemini", keyPage: "https://aistudio.google.com/apikey" },
  deepseek: { name: "DeepSeek", keyPage: "https://platform.deepseek.com/api_keys" },
  muse: { name: "Muse", keyPage: "https://dev.meta.ai" },
} as const

export type MyAi = keyof typeof MY_AIS
export const MY_AI_KEYS = Object.keys(MY_AIS) as MyAi[]

export function isMyAi(value: unknown): value is MyAi {
  return typeof value === "string" && Object.hasOwn(MY_AIS, value)
}

/** Sent on the window when the person connects, switches or removes one, so an open chat shows the right model. */
export const MY_AI_CHANGED = "my-ai-changed"

/** What the Plugins page and the chat's model list are told. The keys themselves never leave the server. */
export type MyAiStatus = {
  /** The last four characters of each saved key. */
  saved: Partial<Record<MyAi, string>>
  /** The one Gaia runs on now, or "" for VisualCNS's. */
  using: MyAi | ""
  /** Off when a company admin has stopped the team using their own AI here. */
  allowed: boolean
  /** The model each one runs, by the name people know it by. */
  models: Record<MyAi, string>
  canManage: boolean
}
