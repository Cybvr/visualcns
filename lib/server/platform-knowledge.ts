import { adminServices } from "@/lib/firebase-admin"
import { knowledgeDocId, knowledgeText } from "@/lib/ngai-knowledge"

export const KNOWLEDGE_RULES = `What VisualCNS has told you about itself follows. It is the source of truth for questions about
VisualCNS: its services, pricing, process, policies and contacts. Answer from it, and never contradict it.
If it doesn't cover a question about VisualCNS, say you're not sure and suggest asking VisualCNS directly.
Don't guess or use web_search for facts about VisualCNS.`

/** VisualCNS's knowledge from Settings > Gaia Knowledge, for Gaia's instructions. */
export async function platformKnowledge(): Promise<string> {
  try {
    const { db } = adminServices()
    const snapshot = await db.collection("settings").doc(knowledgeDocId()).get()
    return knowledgeText(snapshot.data()).trim()
  } catch {
    return ""
  }
}
