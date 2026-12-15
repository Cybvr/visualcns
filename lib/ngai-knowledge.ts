/**
 * VisualCNS's knowledge for Ngai: one block of text about VisualCNS that Ngai
 * treats as the source of truth when clients ask about it. Stored in the
 * `settings` collection as one document. Plain module, so the agent route can use it too.
 */

export const MAX_KNOWLEDGE_LENGTH = 60000
export const NGAI_KNOWLEDGE_DOC_ID = "visualcns__ngai-knowledge"

/** Boxes from the first version, folded into the one text if it hasn't been saved since. */
const OLD_SECTIONS = [
  ["about", "About us"],
  ["services", "Services"],
  ["pricing", "Pricing"],
  ["process", "How we work"],
  ["policies", "Policies"],
  ["contact", "Contact and hours"],
  ["faqs", "FAQs"],
] as const

export function knowledgeDocId() {
  return NGAI_KNOWLEDGE_DOC_ID
}

export function knowledgeText(data: Record<string, unknown> | undefined): string {
  if (typeof data?.content === "string") return data.content.slice(0, MAX_KNOWLEDGE_LENGTH)
  return OLD_SECTIONS
    .filter(([key]) => typeof data?.[key] === "string" && String(data[key]).trim())
    .map(([key, label]) => `## ${label}\n${String(data?.[key]).trim()}`)
    .join("\n\n")
    .slice(0, MAX_KNOWLEDGE_LENGTH)
}
