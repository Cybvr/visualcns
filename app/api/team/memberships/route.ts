import { NextResponse, type NextRequest } from "next/server"
import { FieldValue, type DocumentData, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { worksAt } from "@/lib/company-membership"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Companies the signed-in person has been added to, by their account or by their email.
 * Being added from a Team page makes a login for that email; if the person then signs in
 * another way (e.g. Google gave them a new login), the membership sits on the old record.
 * - GET              the companies, so sign-up can offer them instead of "Name your company"
 * - POST { companyId } opens one: moves a membership found by email onto this login
 */

type Found = { companyId: string; from: DocumentSnapshot<DocumentData> | null }

function companiesOf(data: DocumentData | undefined): string[] {
  if (!data) return []
  const ids = [data.companyId, ...(Array.isArray(data.companyIds) ? data.companyIds : [])]
  return ids.filter((id): id is string => typeof id === "string" && id.length > 0)
}

async function caller(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return null
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  return decoded ? { db, decoded } : null
}

async function memberships(db: Firestore, uid: string, email: string, emailVerified: boolean) {
  const own = await db.collection("users").doc(uid).get()
  const found = new Map<string, Found>()
  for (const companyId of companiesOf(own.data())) found.set(companyId, { companyId, from: null })

  // Only a verified email may claim memberships held by another login with that address.
  if (email && emailVerified) {
    const others = (await db.collection("users").where("email", "==", email).get()).docs
    // The login made from a Team page may hold the membership even if its stored email differs in case.
    const account = await adminServices().auth.getUserByEmail(email).catch(() => null)
    if (account && account.uid !== uid && !others.some((doc) => doc.id === account.uid)) {
      const doc = await db.collection("users").doc(account.uid).get()
      if (doc.exists) others.push(doc as (typeof others)[number])
    }
    for (const other of others) {
      if (other.id === uid || !["client", "admin"].includes(other.get("role"))) continue
      for (const companyId of companiesOf(other.data())) if (!found.has(companyId)) found.set(companyId, { companyId, from: other })
    }
  }
  return { own, found }
}

export async function GET(request: NextRequest) {
  const who = await caller(request)
  if (!who) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const { db, decoded } = who
  const { found } = await memberships(db, decoded.uid, (decoded.email || "").toLowerCase(), decoded.email_verified === true)
  const companies = (await Promise.all([...found.keys()].map(async (id) => {
    const org = (await db.collection("organizations").doc(id).get()).data()
    if (!org) return null
    // Same as the dashboard header: the company's logo (Settings > Organisation), else its primary contact's photo.
    const text = (value: unknown) => (typeof value === "string" ? value : "")
    const contact = !text(org.logoUrl) && org.primaryContactId ? (await db.collection("users").doc(String(org.primaryContactId)).get()).data() : undefined
    const logoUrl = text(org.logoUrl) || text(contact?.photoURL)
    return { id, name: String(org.name || "Your company"), ref: String(org.slug || id), logoUrl }
  }))).filter(Boolean)
  return NextResponse.json({ companies })
}

export async function POST(request: NextRequest) {
  const who = await caller(request)
  if (!who) return NextResponse.json({ error: "Please sign in again." }, { status: 401 })
  const { db, decoded } = who
  const body = (await request.json().catch(() => ({}))) as { companyId?: unknown }
  const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
  const { own, found } = await memberships(db, decoded.uid, (decoded.email || "").toLowerCase(), decoded.email_verified === true)
  const match = found.get(companyId)
  if (!match) return NextResponse.json({ error: "You haven't been added to that company." }, { status: 403 })

  const orgRef = db.collection("organizations").doc(companyId)
  const org = (await orgRef.get()).data()
  if (!org) return NextResponse.json({ error: "We couldn't find that company." }, { status: 404 })

  if (match.from) {
    const other = match.from
    const ownData = own.data() ?? {}
    const role = (await orgRef.collection("teamRoles").doc(other.id).get()).get("role") === "admin" ? "admin" : "member"
    const batch = db.batch()
    batch.set(own.ref, {
      ...(ownData.companyId ? { companyIds: FieldValue.arrayUnion(companyId) } : { companyId }),
      role: ownData.role || other.get("role") || "client",
      email: (decoded.email || "").toLowerCase(),
      displayName: ownData.displayName || other.get("displayName") || "",
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true })
    batch.set(orgRef.collection("teamRoles").doc(decoded.uid), { role })
    batch.delete(orgRef.collection("teamRoles").doc(other.id))
    batch.update(other.ref, {
      ...(other.get("companyId") === companyId ? { companyId: FieldValue.delete() } : {}),
      companyIds: FieldValue.arrayRemove(companyId),
      updatedAt: FieldValue.serverTimestamp(),
    })
    if (org.primaryContactId === other.id) batch.update(orgRef, { primaryContactId: decoded.uid })
    await batch.commit()
  } else if (!own.get("companyId") && worksAt(own.data(), companyId)) {
    // Listed only in companyIds: make it the main company so sign-in lands there.
    await own.ref.update({ companyId, companyIds: FieldValue.arrayRemove(companyId), updatedAt: FieldValue.serverTimestamp() })
  }

  return NextResponse.json({ ref: String(org.slug || companyId) })
}
