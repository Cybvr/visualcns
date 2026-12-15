import { NextRequest, NextResponse } from "next/server"
import { adminServices } from "@/lib/firebase-admin"

export const runtime = "nodejs"

export async function GET() {
  const { db } = adminServices()
  const owner = await db.collection("organizations")
    .where("isOwner", "==", true)
    .limit(1)
    .get()
  if (owner.empty) return NextResponse.json({ error: "Platform profile unavailable" }, { status: 404 })

  const data = owner.docs[0].data()
  const settings = (await db.collection("platform").doc("settings").get()).data()
  return NextResponse.json({ profile: {
    name: settings?.name || data.name || "",
    logoUrl: settings?.logoUrl || data.logoUrl || "",
    address: data.address || "",
    email: data.email || "",
    phone: data.phone || "",
    website: data.website || "",
    taxNumber: data.taxNumber || "",
  } })
}
