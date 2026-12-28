import type { NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { pushPublicKey, saveSubscription, validSubscription } from "@/lib/server/push"
import { signedInViewer } from "@/lib/server/viewer"

export const runtime = "nodejs"

/** "key" returns what the browser needs to allow notifications; "add" saves the browser. */
export async function POST(request: NextRequest) {
  const viewer = await signedInViewer(request)
  if (!viewer) return Response.json({}, { status: 401 })
  const body = await request.json().catch(() => null) as { action?: string; subscription?: unknown } | null
  const { db } = adminServices()
  if (body?.action === "key") return Response.json({ key: await pushPublicKey(db) })
  const subscription = body?.action === "add" ? validSubscription(body.subscription) : null
  if (!subscription) return Response.json({}, { status: 400 })
  await saveSubscription(db, viewer.uid, subscription)
  return Response.json({})
}
