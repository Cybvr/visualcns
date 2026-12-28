type Turn = { role: string; content: string; images?: unknown[]; files?: unknown[]; mentions?: unknown[] }

// Only whole social turns qualify. "Yes", "continue", and greetings with tasks need tools.
const social = /^(?:(?:hi|hello|hey|good morning|good afternoon|good evening)(?: there| gaia)?|how are you(?: doing)?|i(?:['’]?m| am) (?:good|fine|great|well)(?: thanks)?|thanks(?: gaia)?|thank you(?: gaia)?|bye|goodbye)[.!?]*$/i

export function casualInput(messages: Turn[]) {
  const last = messages[messages.length - 1]
  if (last?.role !== "user" || !social.test(last.content.trim())) return null
  const recent = messages.slice(-6)
  if (recent.some(m => m.images?.length || m.files?.length || m.mentions?.length ||
    (m.role === "user" && !social.test(m.content.trim())))) return null
  return recent.map(m => ({ role: m.role === "user" ? "user" as const : "assistant" as const, content: m.content.slice(0, 500) }))
}

/** Nothing but a hello, which the Gaia chat answers with its greeting and cards. */
export const isGreeting = (text: string) => /^(?:hi|hello|hey|good morning|good afternoon|good evening)(?: there| gaia)?[.!?]*$/i.test(text.trim())
