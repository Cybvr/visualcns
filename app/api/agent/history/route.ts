import { FieldValue } from "firebase-admin/firestore"
import type { NextRequest } from "next/server"
import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"
import { taskViewer } from "@/lib/server/tasks"

const valid = (value: unknown): value is string =>
  typeof value === "string" && !!value && value === value.trim() && !value.includes("/") && value !== "." && value !== ".."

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

  if (action === "list") {
    const snapshot = await chats.orderBy("updatedAt", "desc").get()
    return Response.json(snapshot.docs.map(chat => row(chat.id, chat.data())))
  }
  if (!valid(id)) return Response.json({}, { status: 400 })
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
