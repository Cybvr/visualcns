import { randomUUID } from "node:crypto"
import Anthropic from "@anthropic-ai/sdk"
import { FunctionCallingConfigMode, GoogleGenAI, type Content, type GenerateContentConfig, type Part } from "@google/genai"
import OpenAI from "openai"

import type { MyAi } from "@/lib/my-ai"

/*
 * The AI behind Gaia's chat. The chat is written in OpenAI's Responses format; Claude and
 * Gemini are put behind the same shape here, so the tools and the loop that runs them are
 * the same whichever one answers.
 *
 * Claude and Gemini need their own turns handed back exactly as they wrote them, so each
 * answer carries the original as a `native_turn` item beside the readable ones. A brain is
 * made for one chat turn and keeps what that turn needs, so don't share one between chats.
 */

export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-6-luna"
const CLAUDE_MODEL = process.env.GAIA_CLAUDE_MODEL || "claude-opus-5-6"
const GEMINI_MODEL = process.env.GAIA_GEMINI_MODEL || "gemini-3.8-flash"

/** A Responses API input item: a message, a tool's result, or something from an earlier answer. */
type Item = Record<string, any>
type Ask = { instructions: string; input: Item[]; tools?: Item[]; quick?: boolean }

export type BrainAnswer = {
  id?: string
  model?: string
  output: Item[]
  output_text: string
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } | null
}

export type Brain = {
  model: string
  ask(request: Ask): Promise<BrainAnswer>
  /** A tiny real reply, because listing models works even when the account has no credit. */
  check(): Promise<unknown>
}

export function createBrain(ai: MyAi, key: string): Brain {
  return ai === "claude" ? claudeBrain(key) : ai === "gemini" ? geminiBrain(key) : openaiBrain(key)
}

function openaiBrain(key: string): Brain {
  const client = new OpenAI({ apiKey: key })
  return {
    model: OPENAI_MODEL,
    ask: ({ instructions, input, tools }) => client.responses.create({ model: OPENAI_MODEL, instructions, input: input as any, ...(tools ? { tools: tools as any } : {}) }) as Promise<BrainAnswer>,
    check: () => client.responses.create({ model: OPENAI_MODEL, input: "Reply with OK.", max_output_tokens: 16 }, { timeout: 30_000, maxRetries: 0 }),
  }
}

const CUT_SHORT = "The reply was cut off before it finished."
const DECLINED = "Sorry, I can't help with that one."

/** The parts of a message, whether it was sent as plain text or as a list. */
function partsOf(content: unknown): Item[] {
  if (typeof content === "string") return content.trim() ? [{ type: "input_text", text: content }] : []
  return Array.isArray(content) ? content.filter((part) => part?.type !== "input_text" || String(part.text ?? "").trim()) : []
}

/** Both need the conversation to open and close with the person. */
function framed<T>(turns: T[], isPerson: (turn: T) => boolean, person: (text: string) => T): T[] {
  const framedTurns = [...turns]
  if (!framedTurns.length || !isPerson(framedTurns[0])) framedTurns.unshift(person("(Earlier in this chat)"))
  if (!isPerson(framedTurns[framedTurns.length - 1])) framedTurns.push(person("Continue."))
  return framedTurns
}

const link = (title: unknown, url: string) => `[${String(title || new URL(url).hostname).replace(/[[\]]/g, "")}](${url})`

/* ---------------------------------- Claude ---------------------------------- */

type ClaudeMessage = Anthropic.Beta.Messages.BetaMessageParam
type ClaudeBlock = Anthropic.Beta.Messages.BetaContentBlockParam

export function toClaude(input: Item[]): ClaudeMessage[] {
  const messages: ClaudeMessage[] = []
  for (const item of input) {
    if (item.type === "native_turn") {
      messages.push(...(item.turns as ClaudeMessage[]))
    } else if (item.type === "function_call_output") {
      const result: ClaudeBlock = { type: "tool_result", tool_use_id: item.call_id, content: item.output, ...(item.failed ? { is_error: true } : {}) }
      // Results of calls made together have to go back together.
      const last = messages[messages.length - 1]
      if (last?.role === "user" && Array.isArray(last.content) && last.content.every((block) => block.type === "tool_result")) last.content.push(result)
      else messages.push({ role: "user", content: [result] })
    } else if (item.role) {
      const content = partsOf(item.content).map((part): ClaudeBlock =>
        part.type === "input_image" ? { type: "image", source: { type: "url", url: part.image_url } }
          : part.type === "input_file" ? { type: "document", source: { type: "url", url: part.file_url }, title: part.filename }
            : { type: "text", text: part.text })
      if (content.length) messages.push({ role: item.role === "assistant" ? "assistant" : "user", content })
    }
    // Anything else is the readable copy of a turn that was just handed back whole.
  }
  return framed(messages, (message) => message.role === "user", (text) => ({ role: "user", content: text }))
}

/** Claude's words, with a link after anything it took from the web. */
function claudeText(content: Anthropic.Beta.Messages.BetaContentBlock[]) {
  return content.map((block) => {
    if (block.type !== "text") return ""
    const pages = new Map((block.citations ?? []).flatMap((citation) => citation.type === "web_search_result_location" ? [[citation.url, link(citation.title, citation.url)] as const] : []))
    return pages.size ? `${block.text} (${[...pages.values()].join(", ")})` : block.text
  }).join("")
}

function claudeBrain(key: string): Brain {
  const client = new Anthropic({ apiKey: key })
  let tools: Anthropic.Beta.Messages.BetaToolUnion[] | undefined
  let container: string | undefined
  return {
    model: CLAUDE_MODEL,
    async ask({ instructions, input, tools: offered, quick }) {
      // The tools stay as first sent: changing them mid-turn makes Claude's earlier thinking invalid.
      // The chat itself refuses a tool it has withdrawn.
      tools ??= offered?.map((tool) => tool.type === "web_search"
        ? { type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 5 }
        : { name: tool.name, description: tool.description, input_schema: tool.parameters })
      const messages = toClaude(input)
      const turns: ClaudeMessage[] = []
      const content: Anthropic.Beta.Messages.BetaContentBlock[] = []
      let read = 0
      let wrote = 0
      let answer: Anthropic.Beta.Messages.BetaMessage
      // A long web search can pause. Sending the turn back carries it on.
      for (let resumes = 0; ; resumes += 1) {
        // Streamed only so a long reply doesn't time out.
        answer = await client.beta.messages.stream({
          model: CLAUDE_MODEL,
          max_tokens: 32_000,
          system: instructions,
          messages: [...messages, ...turns],
          ...(tools ? { tools } : {}),
          ...(container ? { container } : {}),
          output_config: { effort: quick ? "low" : "medium" },
          cache_control: { type: "ephemeral" },
          // When Claude's own safety check stops a harmless request, another Claude model answers it.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        }).finalMessage()
        container = answer.container?.id ?? container
        read += answer.usage.input_tokens + (answer.usage.cache_read_input_tokens ?? 0) + (answer.usage.cache_creation_input_tokens ?? 0)
        wrote += answer.usage.output_tokens
        turns.push({ role: "assistant", content: answer.content as ClaudeBlock[] })
        content.push(...answer.content)
        if (answer.stop_reason !== "pause_turn") break
        if (resumes >= 4) throw new Error(CUT_SHORT)
      }
      const usage = { input_tokens: read, output_tokens: wrote, total_tokens: read + wrote }
      const base = { id: answer.id, model: answer.model, usage }
      if (answer.stop_reason === "refusal") return { ...base, output: [], output_text: DECLINED }
      // Calls are only whole when Claude stopped in order to make them.
      const calls = answer.stop_reason === "tool_use" ? content.flatMap((block) => block.type === "tool_use" ? [{ type: "function_call", name: block.name, arguments: JSON.stringify(block.input), call_id: block.id }] : []) : []
      const text = claudeText(content)
      if (!calls.length && !text.trim()) throw new Error(CUT_SHORT)
      const searched = content.some((block) => block.type === "server_tool_use" && block.name === "web_search")
      return { ...base, output: [{ type: "native_turn", turns }, ...(searched ? [{ type: "web_search_call" }] : []), ...calls], output_text: text }
    },
    check: () => client.messages.create({ model: CLAUDE_MODEL, max_tokens: 16, messages: [{ role: "user", content: "Reply with OK." }] }, { timeout: 30_000, maxRetries: 0 }),
  }
}

/* ---------------------------------- Gemini ---------------------------------- */

const IMAGE_TYPES: Record<string, string> = { png: "image/png", webp: "image/webp", gif: "image/gif", bmp: "image/bmp" }

function imageType(url: string) {
  const extension = decodeURIComponent(url.split("?")[0]).split(".").pop()?.toLowerCase() ?? ""
  return IMAGE_TYPES[extension] ?? "image/jpeg"
}

export function toGemini(input: Item[]): Content[] {
  const contents: Content[] = []
  /** Gemini's results are matched by name, and by id when it gave one. */
  const calls = new Map<string, { name: string; id?: string }>()
  for (const item of input) {
    if (item.type === "native_turn") {
      contents.push(...(item.turns as Content[]))
    } else if (item.type === "function_call") {
      calls.set(item.call_id, { name: item.name, id: item.native_id })
    } else if (item.type === "function_call_output") {
      const call = calls.get(item.call_id)
      const part: Part = { functionResponse: { name: call?.name ?? "unknown", ...(call?.id ? { id: call.id } : {}), response: { result: JSON.parse(item.output) } } }
      const last = contents[contents.length - 1]
      if (last?.role === "user" && last.parts?.every((entry) => entry.functionResponse)) last.parts.push(part)
      else contents.push({ role: "user", parts: [part] })
    } else if (item.role) {
      const parts = partsOf(item.content).map((part): Part =>
        part.type === "input_image" ? { fileData: { fileUri: part.image_url, mimeType: imageType(part.image_url) } }
          : part.type === "input_file" ? { fileData: { fileUri: part.file_url, mimeType: "application/pdf" } }
            : { text: part.text })
      if (parts.length) contents.push({ role: item.role === "assistant" ? "model" : "user", parts })
    }
  }
  return framed(contents, (content) => content.role === "user", (text) => ({ role: "user", parts: [{ text }] }))
}

function geminiBrain(key: string): Brain {
  const client = new GoogleGenAI({ apiKey: key })
  let tools: Pick<GenerateContentConfig, "tools" | "toolConfig"> | undefined
  return {
    model: GEMINI_MODEL,
    async ask({ instructions, input, tools: offered }) {
      if (!tools && offered) {
        const functions = offered.filter((tool) => tool.type === "function")
        const search = offered.some((tool) => tool.type === "web_search")
        tools = {
          tools: [
            ...(functions.length ? [{ functionDeclarations: functions.map((tool) => ({ name: tool.name, description: tool.description, parametersJsonSchema: tool.parameters })) }] : []),
            ...(search ? [{ googleSearch: {} }] : []),
          ],
          // Google only lets its search and our tools share a request in this mode.
          ...(functions.length && search ? { toolConfig: { includeServerSideToolInvocations: true, functionCallingConfig: { mode: FunctionCallingConfigMode.VALIDATED } } } : {}),
        }
      }
      const request = { model: GEMINI_MODEL, contents: toGemini(input), config: { systemInstruction: instructions, ...tools } }
      let answer = await client.models.generateContent(request)
      // Now and then Gemini garbles a tool call. Asking again is Google's own advice.
      if (answer.candidates?.[0]?.finishReason === "MALFORMED_FUNCTION_CALL") answer = await client.models.generateContent(request)

      const candidate = answer.candidates?.[0]
      const parts = candidate?.content?.parts ?? []
      const counts = answer.usageMetadata
      const base = {
        id: answer.responseId,
        model: answer.modelVersion,
        usage: { input_tokens: counts?.promptTokenCount, output_tokens: (counts?.candidatesTokenCount ?? 0) + (counts?.thoughtsTokenCount ?? 0), total_tokens: counts?.totalTokenCount },
      }
      if (answer.promptFeedback?.blockReason || (!parts.length && candidate?.finishReason && ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"].includes(candidate.finishReason))) {
        return { ...base, output: [], output_text: DECLINED }
      }
      const calls = candidate?.finishReason === "STOP" ? parts.flatMap(({ functionCall }) => functionCall?.name ? [{
        type: "function_call", name: functionCall.name, arguments: JSON.stringify(functionCall.args ?? {}), call_id: functionCall.id ?? randomUUID(), native_id: functionCall.id,
      }] : []) : []
      const words = parts.map((part) => (part.thought ? "" : part.text ?? "")).join("")
      if (!calls.length && !words.trim()) throw new Error(CUT_SHORT)
      const grounding = candidate?.groundingMetadata
      const pages = new Map((grounding?.groundingChunks ?? []).flatMap(({ web }) => (web?.uri ? [[web.uri, link(web.title, web.uri)] as const] : [])))
      const searched = Boolean(grounding?.webSearchQueries?.length)
      return {
        ...base,
        output: [{ type: "native_turn", turns: [candidate!.content!] }, ...(searched ? [{ type: "web_search_call" }] : []), ...calls],
        output_text: words && pages.size && !calls.length ? `${words.trimEnd()}\n\nSources: ${[...pages.values()].slice(0, 6).join(", ")}` : words,
      }
    },
    check: () => client.models.generateContent({ model: GEMINI_MODEL, contents: "Reply with OK.", config: { maxOutputTokens: 16, abortSignal: AbortSignal.timeout(30_000) } }),
  }
}
