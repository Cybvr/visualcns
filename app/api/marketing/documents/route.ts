import { tsToMillis } from "@/lib/timestamps"
import { resolveCaller } from "@/lib/server/marketing-caller"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * The written documents in a company's Library: the ones its own Gaia chats made, and the
 * ones VisualCNS has shared. VisualCNS's own drafts stay out until they are sent.
 */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  const snapshot = await caller.db.collection("companyDocuments").where("companyId", "==", caller.companyId).get()
  const documents = snapshot.docs
    .filter((item) => caller.isAdmin || item.get("source") === "gaia" || item.get("shareEnabled") === true || (item.get("status") || "draft") !== "draft")
    .map((item) => {
      const { createdAt, updatedAt, ...data } = item.data()
      return { ...data, id: item.id, createdMs: tsToMillis(createdAt), updatedMs: tsToMillis(updatedAt) || tsToMillis(createdAt) }
    })
  return Response.json({ documents }, { headers: { "cache-control": "no-store" } })
}
