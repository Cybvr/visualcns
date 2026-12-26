import type { DocumentData } from "firebase-admin/firestore"
import type { NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"

export type Viewer = { uid: string; data: DocumentData; superadmin: boolean }

/** Who is asking, or null when they aren't signed in with a finished account. */
export async function signedInViewer(request: NextRequest): Promise<Viewer | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return null
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) return null
  const data = (await db.collection("users").doc(decoded.uid).get()).data()
  return data?.role ? { uid: decoded.uid, data, superadmin: data.role === "superadmin" } : null
}
