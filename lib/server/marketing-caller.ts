import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"
import { actingUser } from "@/lib/server/acting-user"

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })
}

/** Signed-in superadmins, company admins, or the company's own users. */
export async function resolveCaller(request: Request, companyId: string) {
  const authorization = request.headers.get("authorization") || ""
  // A campaign run carrying on by itself. What the person may do is checked below all the same.
  let uid = actingUser(request)
  if (!uid && !authorization.startsWith("Bearer ")) return { error: json({ error: "Please sign in to use Marketing." }, 401) }
  if (!companyId) return { error: json({ error: "Missing company." }, 400) }

  const { auth, db } = adminServices()
  if (!uid) try {
    uid = (await auth.verifyIdToken(authorization.slice(7))).uid
  } catch {
    return { error: json({ error: "Could not verify your account." }, 401) }
  }
  const [userSnapshot, organizationSnapshot] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("organizations").doc(companyId).get(),
  ])
  const user = userSnapshot.data()
  if (!user) return { error: json({ error: "Your account is not ready." }, 403) }
  const role = String(user.role || "")
  if (!role) return { error: json({ error: "Your account setup is incomplete." }, 403) }
  const isAdmin = role === "superadmin"
  const org = organizationSnapshot.data()
  if (!org) return { error: json({ error: "Company not found." }, 404) }
  if (!isAdmin && !worksAt(user, companyId)) return { error: json({ error: "You can only view your own company." }, 403) }
  return { db, companyId, isAdmin, uid, website: typeof org.website === "string" ? org.website : "" }
}
