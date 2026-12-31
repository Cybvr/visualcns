import { FieldValue, Timestamp } from "firebase-admin/firestore"
import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { clearUsage } from "@/lib/server/credits"
import { planAccess, TRIAL_DAYS, TRIAL_TIER } from "@/lib/subscription"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
    if (!token) return NextResponse.json({ error: "Sign in required." }, { status: 401 })
    const { auth, db } = adminServices()
    const caller = await auth.verifyIdToken(token).catch(() => null)
    if (!caller) return NextResponse.json({ error: "Sign in again." }, { status: 401 })
    if ((await db.collection("users").doc(caller.uid).get()).data()?.role !== "superadmin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 })
    }

    const body = (await request.json().catch(() => null)) ?? {}
    const { companyId } = body
    // A reset is a whole new trial: full length, nothing used. Otherwise only the end date moves.
    const reset = body.reset === true
    const endDate = reset ? Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000 : body.endDate
    if (typeof companyId !== "string" || !companyId.trim() || companyId.includes("/") || !Number.isSafeInteger(endDate) || endDate <= Date.now() || endDate > 253402300799999) {
      return NextResponse.json({ error: "Choose a company and a future trial end date." }, { status: 400 })
    }
    const company = db.collection("organizations").doc(companyId)
    const billing = db.collection("visitorBilling").doc(companyId)
    const trialEndsAt = await db.runTransaction(async (tx) => {
      if (!(await tx.get(company)).exists) return null
      const current = (await tx.get(billing)).data()
      const { state } = planAccess(current)
      if (reset && (state === "active" || state === "grace")) return "paid" as const
      if (reset) clearUsage(tx, db, companyId)
      tx.set(billing, {
        companyId,
        trialEndsAt: Timestamp.fromMillis(endDate),
        updatedAt: FieldValue.serverTimestamp(),
        ...(!current || reset ? { status: "trialing", trialTier: TRIAL_TIER } : {}),
        ...(!current ? { paidUntil: null, createdAt: FieldValue.serverTimestamp() } : {}),
      }, { merge: true })
      return endDate
    })
    if (trialEndsAt === null) return NextResponse.json({ error: "Company not found." }, { status: 404 })
    if (trialEndsAt === "paid") return NextResponse.json({ error: "This company is on a paid plan." }, { status: 409 })
    return NextResponse.json({ trialEndsAt })
  } catch (error) {
    console.error("Could not update company trial", error)
    return NextResponse.json({ error: "Could not save the trial end date. Please try again." }, { status: 500 })
  }
}
