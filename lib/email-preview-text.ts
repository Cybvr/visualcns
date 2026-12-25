/** The longest preview text someone can write. Inboxes show about this much at most. */
export const PREVIEW_TEXT_MAX = 150

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " }
const GREETING = /^(hi|hello|hey|dear|good (morning|afternoon|evening))\b/i

/**
 * The line an inbox shows after the subject: what the sender wrote, or the
 * first sentence of the message after its greeting. "" when there is neither.
 */
export function emailPreviewText(written: string | undefined, bodyHtml: string) {
  const own = written?.replace(/\s+/g, " ").trim()
  if (own) return own.slice(0, PREVIEW_TEXT_MAX)
  const lines = bodyHtml
    .replace(/<(style|script|title)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|td|tr|table|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name])
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
  const line = (lines.length > 1 && lines[0].length <= 60 && GREETING.test(lines[0]) ? lines[1] : lines[0]) ?? ""
  const sentence = line.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? line
  return sentence.length <= PREVIEW_TEXT_MAX ? sentence : `${sentence.slice(0, PREVIEW_TEXT_MAX - 1).trimEnd()}…`
}
