import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"

export async function resolveEmailCaller(request: Request, companyIdParam = "") {
  const authorization = request.headers.get("authorization")
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""
  if (!idToken) return { error: NextResponse.json({ error: "Your session has expired. Sign in again and retry." }, { status: 401 }) }
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(idToken).catch(() => null)
  if (!decoded) return { error: NextResponse.json({ error: "Your session has expired. Sign in again and retry." }, { status: 401 }) }
  const account = (await db.collection("users").doc(decoded.uid).get()).data()
  const agencyId = typeof account?.agencyId === "string" ? account.agencyId.trim() : ""
  const isAdmin = account?.role === "admin" || account?.role === "superadmin"
  const companyId = companyIdParam.trim()
  if (!agencyId || (!isAdmin && (!companyId || !worksAt(account, companyId)))) {
    return { error: NextResponse.json({ error: "You don't have access to this inbox." }, { status: 403 }) }
  }
  if (companyId) {
    const org = (await db.collection("organizations").doc(companyId).get()).data()
    if (!org || (org.agencyId && org.agencyId !== agencyId)) {
      return { error: NextResponse.json({ error: "Company not found." }, { status: 404 }) }
    }
  }
  return { db, agencyId, companyId }
}
