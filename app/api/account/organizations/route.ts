import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"

export const runtime = "nodejs"

/**
 * The organizations the signed-in person can open, for the selector in the sidebar:
 * the ones they belong to, or all of the agency's when they run the agency.
 * Read here because people outside the agency can't read organization records directly.
 */
export async function GET(request: Request) {
  const authorization = request.headers.get("authorization")
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""
  const { auth, db } = adminServices()
  const decoded = idToken ? await auth.verifyIdToken(idToken).catch(() => null) : null
  if (!decoded) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })

  try {
    const account = (await db.collection("users").doc(decoded.uid).get()).data() ?? {}
    const agencyId = typeof account.agencyId === "string" ? account.agencyId.trim() : ""
    if (!agencyId) return NextResponse.json({ organizations: [] })

    let docs: FirebaseFirestore.DocumentSnapshot[] = []
    if (account.role === "admin" || account.role === "superadmin") {
      docs = (await db.collection("organizations").where("agencyId", "==", agencyId).get()).docs
    } else {
      const ids = [account.companyId, ...(Array.isArray(account.companyIds) ? account.companyIds : [])]
        .filter((id): id is string => typeof id === "string" && Boolean(id.trim()))
      const refs = [...new Set(ids)].map((id) => db.collection("organizations").doc(id))
      docs = refs.length ? (await db.getAll(...refs)).filter((doc) => doc.exists && doc.data()?.agencyId === agencyId) : []
    }

    const organizations = docs
      .map((doc) => {
        const data = doc.data() ?? {}
        return {
          id: doc.id,
          name: typeof data.name === "string" && data.name.trim() ? data.name.trim() : "Untitled organization",
          slug: typeof data.slug === "string" ? data.slug : "",
          logoUrl: typeof data.logoUrl === "string" ? data.logoUrl : "",
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
    return NextResponse.json({ organizations })
  } catch (error) {
    console.error("Error loading organizations:", error)
    return NextResponse.json({ error: "Couldn't load your organizations." }, { status: 500 })
  }
}
