import { FieldValue } from "firebase-admin/firestore"

import type { Article } from "@/lib/marketing-flow"
import { ARTICLES, addArticles, listArticles } from "@/lib/server/marketing-articles"
import { resolveCaller } from "@/lib/server/marketing-caller"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } })

/** The articles in a company's Library. */
export async function GET(request: Request) {
  const caller = await resolveCaller(request, new URL(request.url).searchParams.get("companyId") || "")
  if ("error" in caller) return caller.error
  return json({ articles: await listArticles(caller.db, caller.companyId) })
}

/**
 * save: change an article, or add one when there is no id. Fields left out stay as they are.
 * duplicate: add a draft copy of one.
 * remove: delete one.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null) ?? {}) as { companyId?: string; action?: string; id?: string; title?: string; body?: string; status?: string }
  const caller = await resolveCaller(request, String(body.companyId || ""))
  if ("error" in caller) return caller.error
  const { db, companyId } = caller

  const id = String(body.id || "").trim()
  if (id.includes("/")) return json({ error: "That article doesn't exist." }, 404)
  const ref = id ? db.collection(ARTICLES).doc(id) : null
  if (ref && (await ref.get()).get("companyId") !== companyId) return json({ error: "That article doesn't exist." }, 404)

  const title = body.title === undefined ? undefined : String(body.title).trim().replace(/\s+/g, " ").slice(0, 200)
  const text = body.body === undefined ? undefined : String(body.body).trim()
  if (text && text.length > 50000) return json({ error: "That article is too long." }, 400)

  let savedId = id
  if (body.action === "save") {
    if (title === "" || (!ref && !title)) return json({ error: "Give the article a title." }, 400)
    if (ref) {
      const patch: Partial<Article> = { updatedAt: new Date().toISOString() }
      if (title !== undefined) patch.title = title
      if (text !== undefined) patch.body = text
      if (body.status === "Draft" || body.status === "Published") patch.status = body.status
      await ref.update(patch)
    } else {
      ;[savedId] = await addArticles(db, companyId, [{ title: title!, body: text ?? "" }])
    }
  } else if (body.action === "duplicate" && ref) {
    const source = (await ref.get()).data()!
    const now = new Date().toISOString()
    const copy = await db.collection(ARTICLES).add({ ...source, title: `${String(source.title || "Untitled article").slice(0, 193)} (Copy)`, status: "Draft", createdAt: now, updatedAt: now })
    savedId = copy.id
  } else if (body.action === "remove" && ref) {
    await ref.delete()
    // The run that wrote it stops counting it.
    const flowRef = db.collection("marketingFlows").doc(companyId)
    if ((await flowRef.get()).get("flow.articles")) await flowRef.update({ "flow.articles.ids": FieldValue.arrayRemove(id) })
  } else {
    return json({ error: "Unknown action." }, 400)
  }
  return json({ id: savedId, articles: await listArticles(db, companyId) })
}
