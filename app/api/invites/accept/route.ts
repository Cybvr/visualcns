import { createHash } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { cert, getApps, initializeApp } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { FieldValue, getFirestore } from "firebase-admin/firestore"

export const runtime = "nodejs"

function services() {
  const app = getApps()[0] ?? initializeApp({ credential: cert({
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  }) })
  return { auth: getAuth(app), db: getFirestore(app) }
}

function hashToken(token: string) { return createHash("sha256").update(token).digest("hex") }

export async function POST(request: NextRequest) {
  try {
    const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
    const body = await request.json() as { token?: unknown }
    const inviteToken = typeof body.token === "string" ? body.token.trim() : ""
    if (!bearer || !inviteToken) return NextResponse.json({ error: "Sign in and provide an invite token." }, { status: 401 })
    const { auth, db } = services()
    const decoded = await auth.verifyIdToken(bearer)
    const snapshot = await db.collection("invites").where("tokenHash", "==", hashToken(inviteToken)).limit(1).get()
    if (snapshot.empty) return NextResponse.json({ error: "Invite not found or already used." }, { status: 404 })
    const invite = snapshot.docs[0]
    return await db.runTransaction(async (transaction) => {
      const data = (await transaction.get(invite.ref)).data()
      if (!data) return NextResponse.json({ error: "Invite not found." }, { status: 404 })
      if (data.status !== "pending" || data.expiresAt?.toMillis?.() < Date.now()) return NextResponse.json({ error: "Invite is no longer valid." }, { status: 410 })
      if ((decoded.email || "").toLowerCase() !== String(data.email || "").toLowerCase()) return NextResponse.json({ error: "This invite belongs to a different email address." }, { status: 403 })

      if (typeof data.companyId !== "string" || !data.companyId) return NextResponse.json({ error: "Ask for a new invitation to a specific company." }, { status: 410 })
      const userRef = db.collection("users").doc(decoded.uid)
      const existing = await transaction.get(userRef)
      const existingData = existing.data() || {}
      // Older first-time sign-ins were incorrectly provisioned as an admin of a
      // one-user workspace. Treat that untouched workspace as unassigned so the
      // invite can attach the account to the agency that invited it.
      const isUnclaimedWorkspace =
        existingData.role === "admin" &&
        data.role !== "admin" &&
        existingData.agencyId === decoded.uid &&
        existingData.companyId === decoded.uid &&
        existingData.welcomeEmailPending === true
      if (existingData.agencyId && existingData.agencyId !== data.agencyId && !isUnclaimedWorkspace) return NextResponse.json({ error: "This account already belongs to another agency." }, { status: 409 })
      transaction.set(userRef, {
        email: decoded.email || data.email,
        displayName: decoded.name || existingData.displayName || "",
        photoURL: decoded.picture || existingData.photoURL || "",
        role: existingData.role && !isUnclaimedWorkspace ? existingData.role : "client",
        agencyId: data.agencyId,
        companyId: isUnclaimedWorkspace ? data.companyId : existingData.companyId || data.companyId,
        ...(!isUnclaimedWorkspace && existingData.companyId && existingData.companyId !== data.companyId ? { companyIds: FieldValue.arrayUnion(data.companyId) } : {}),
        company: (!isUnclaimedWorkspace && existingData.companyId ? existingData.company : data.company) || "",
        onboardingStatus: "active",
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: existingData.createdAt || FieldValue.serverTimestamp(),
      }, { merge: true })
      transaction.set(db.collection("organizations").doc(data.companyId).collection("teamRoles").doc(decoded.uid), { role: data.role === "admin" ? "admin" : "member" })
      transaction.update(invite.ref, { status: "accepted", acceptedBy: decoded.uid, acceptedAt: FieldValue.serverTimestamp() })
      return NextResponse.json({ ok: true, agencyId: data.agencyId, companyId: data.companyId || decoded.uid })
    })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invite acceptance failed" }, { status: 403 })
  }
}
