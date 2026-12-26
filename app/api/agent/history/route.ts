import { FieldValue } from "firebase-admin/firestore"
import type { NextRequest } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { taskViewer } from "@/lib/server/tasks"

const valid = (value: unknown): value is string =>
  typeof value === "string" && !!value && value === value.trim() && !value.includes("/") && value !== "." && value !== ".."

function revision(snapshot: FirebaseFirestore.DocumentSnapshot) {
  return `${snapshot.updateTime?.seconds}.${snapshot.updateTime?.nanoseconds}`
}

function row(id: string, data: FirebaseFirestore.DocumentData) {
  return {
    id, title: data.title || "Previous chat", messages: data.messages ?? [],
    updatedAt: data.updatedAt?.toMillis?.() ?? 0, context: data.context,
  }
}

// Private history is only accessible through this endpoint. Never accept a user id from the client.
export async function POST(request: NextRequest) {
  const viewer = await taskViewer(request)
  if (!viewer) return Response.json({}, { status: 401 })
  const body = await request.json().catch(() => null)
  const { action, workspace, companyId, id } = body ?? {}
  const platform = workspace === "platform" && companyId === undefined && viewer.superadmin
  const company = workspace === "company" && valid(companyId) && (viewer.superadmin || worksAt(viewer.data, companyId))
  if (!platform && !company) return Response.json({}, { status: 403 })
  const { db } = adminServices()
  if (company && !(await db.collection("organizations").doc(companyId).get()).exists) return Response.json({}, { status: 403 })
  const owner = db.collection("gaiaHistory").doc(viewer.uid)
  const chats = platform ? owner.collection("platform") : owner.collection("companies").doc(companyId).collection("chats")
  const legacy = db.collection("agentConversations").doc(viewer.uid)

  if (action === "list") {
    const snapshot = await chats.orderBy("updatedAt", "desc").get()
    return Response.json(snapshot.docs.map(chat => row(chat.id, chat.data())))
  }
  if (action === "archive") {
    const [root, old] = await Promise.all([legacy.get(), legacy.collection("chats").get()])
    const rows = old.docs.map(chat => ({ ...row(chat.id, chat.data()), root: false, revision: revision(chat) }))
    if (root.exists && root.get("kind") !== "task" && root.get("messages")?.length) {
      rows.push({ ...row("previous-chat", root.data()!), root: true, revision: revision(root) })
    }
    return Response.json(rows.filter(chat => chat.messages.length).sort((a, b) => b.updatedAt - a.updatedAt))
  }
  if (!valid(id)) return Response.json({}, { status: 400 })
  if (action === "assign") {
    const source = body.root === true ? legacy : legacy.collection("chats").doc(id)
    const target = chats.doc()
    const moved = await db.runTransaction(async tx => {
      const original = await tx.get(source)
      const data = original.data()
      if (!data || revision(original) !== body.revision || data.kind === "task" || !Array.isArray(data.messages) || !data.messages.length) return null
      // Keep the transcript and attachments. Never reactivate an old record or campaign link as tool context.
      const copy = { title: data.title || "Previous chat", messages: data.messages, updatedAt: FieldValue.serverTimestamp() }
      tx.create(target, copy)
      if (body.root === true) tx.update(source, { messages: FieldValue.delete() })
      else tx.delete(source)
      return { id: target.id, title: copy.title, messages: copy.messages, updatedAt: Date.now() }
    })
    return moved ? Response.json(moved) : Response.json({}, { status: 409 })
  }
  if (action === "delete") {
    await chats.doc(id).delete()
    return Response.json({})
  }
  if (action === "save" && Array.isArray(body.messages) && typeof body.title === "string") {
    await chats.doc(id).set({
      title: body.title, messages: body.messages.slice(-100), updatedAt: FieldValue.serverTimestamp(),
      ...(body.context ? { context: body.context } : {}),
    })
    return Response.json({})
  }
  return Response.json({}, { status: 400 })
}
