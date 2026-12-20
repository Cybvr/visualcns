import { FieldValue, Timestamp } from "firebase-admin/firestore"
import { NextResponse } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { GRACE_DAYS } from "@/lib/subscription"

export const runtime = "nodejs"
const DAY_MS = 24 * 60 * 60 * 1000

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

    const { companyId, days } = (await request.json().catch(() => null)) ?? {}
    if (typeof companyId !== "string" || !companyId.trim() || companyId.includes("/") || !Number.isInteger(days) || days < 1 || days > 365) {
      return NextResponse.json({ error: "Choose a company and enter 1–365 whole days." }, { status: 400 })
    }
    const company = db.collection("organizations").doc(companyId)
    const billing = db.collection("visitorBilling").doc(companyId)
    const trialEndsAt = await db.runTransaction(async (tx) => {
      if (!(await tx.get(company)).exists) return null
      const current = (await tx.get(billing)).data()
      const now = Date.now()
      const paidUntil = current?.paidUntil?.toMillis() ?? 0
      const paidAccessEndsAt = paidUntil ? paidUntil + GRACE_DAYS * DAY_MS : 0
      const endsAt = Math.max(now, paidAccessEndsAt, current?.trialEndsAt?.toMillis() ?? 0) + days * DAY_MS
      tx.set(billing, {
        companyId,
        trialEndsAt: Timestamp.fromMillis(endsAt),
        updatedAt: FieldValue.serverTimestamp(),
        ...(!current ? { status: "trialing", paidUntil: null, createdAt: FieldValue.serverTimestamp() } : {}),
      }, { merge: true })
      return endsAt
    })
    if (trialEndsAt === null) return NextResponse.json({ error: "Company not found." }, { status: 404 })
    return NextResponse.json({ trialEndsAt })
  } catch (error) {
    console.error("Could not extend company trial", error)
    return NextResponse.json({ error: "Could not add trial days. Please try again." }, { status: 500 })
  }
}
