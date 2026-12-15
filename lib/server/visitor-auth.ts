import type { NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { companyTeamRole, worksAt } from "@/lib/company-membership"

/** A signed-in person who may not manage this company's visitor sign-in. */
export class VisitorRefused extends Error {}

/**
 * Checks the caller may manage a company's visitor sign-in: its own staff, the
 * agency's admins, or a superadmin.
 */
export async function authorizeVisitorManager(request: NextRequest, companyId: string) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token || !companyId) throw new VisitorRefused("Please sign in again.")
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) throw new VisitorRefused("Please sign in again.")
  const user = (await db.collection("users").doc(decoded.uid).get()).data() ?? {}
  const org = (await db.collection("organizations").doc(companyId).get()).data()
  if (!org) throw new VisitorRefused("We couldn't find that company.")
  const agencyId = String(org.agencyId || "")
  const allowed = user.role === "superadmin"
    || (user.agencyId === agencyId && worksAt(user, companyId))
  if (!agencyId || !allowed) throw new VisitorRefused("You can't manage visitor sign-in for this company.")
  const assignment = await db.collection("organizations").doc(companyId).collection("teamRoles").doc(decoded.uid).get()
  const canManageMembers = companyTeamRole(user.role, org.primaryContactId === decoded.uid, assignment.get("role")) === "admin"
  return { auth, db, canManageMembers, uid: decoded.uid, agencyId, org, viewerRole: user.role }
}
