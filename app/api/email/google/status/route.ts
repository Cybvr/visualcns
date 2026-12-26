import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { getPlatformSecret, getCompanySecret, setCompanySecret } from "@/lib/server/platform-secrets"
import { gmailSenders, hasGmailConnection, hasStoredGmailConnection } from "@/lib/server/google-gmail"
import { hasGoogleCalendarConnection } from "@/lib/server/google-calendar"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"
import { worksAt } from "@/lib/company-membership"

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization")
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""
  if (!idToken) return NextResponse.json({ error: "Your session has expired. Sign in again and retry." }, { status: 401 })
  try {
    const { auth, db } = adminServices()
    const decoded = await auth.verifyIdToken(idToken)
    const account = (await db.collection("users").doc(decoded.uid).get()).data() || {}
    if (!account.role) return NextResponse.json({ error: "Your account has no role assigned." }, { status: 403 })
    const companyId = new URL(request.url).searchParams.get("companyId")?.trim() || ""
    if (companyId) {
      const isAdmin = account.role === "superadmin"
      if (!isAdmin && !worksAt(account, companyId)) {
        return NextResponse.json({ error: "You don't have access to this company." }, { status: 403 })
      }
      const org = (await db.collection("organizations").doc(companyId).get()).data()
      if (!org) {
        return NextResponse.json({ error: "Company not found." }, { status: 404 })
      }
      const configured = await hasGmailConnection(companyId)
      const email = await getCompanySecret(companyId, "GMAIL_CONNECTED_EMAIL", "")
      // Saved but no longer accepted by Google: it has to be connected again.
      if (!configured) {
        const needsReconnect = await hasStoredGmailConnection(companyId)
        return NextResponse.json({ configured: false, needsReconnect, calendarConfigured: false, email: needsReconnect ? email || null : null, senders: [] })
      }
      let senders: Awaited<ReturnType<typeof gmailSenders>> = []
      try { senders = await gmailSenders(companyId) } catch { /* Connected mailbox can still send using its primary address. */ }
      return NextResponse.json({ configured: true, calendarConfigured: await hasGoogleCalendarConnection(companyId), email: email || null, senders })
    }
    if (account.role !== "superadmin") return NextResponse.json({ configured: false }, { status: 403 })
    const configured = await hasGmailConnection()
    const calendarConfigured = configured && await hasGoogleCalendarConnection()
    if (!configured) return NextResponse.json({ configured: false, calendarConfigured: false, email: null, senders: [] })
    const email = await getPlatformSecret("GMAIL_CONNECTED_EMAIL", "")
    let senders: Awaited<ReturnType<typeof gmailSenders>> = []
    try { senders = await gmailSenders() } catch { /* The connected mailbox can still send using its primary address. */ }
    return NextResponse.json({ configured: true, calendarConfigured, email: email || null, senders })
  } catch {
    return NextResponse.json({ configured: false, calendarConfigured: false, email: null, senders: [], warning: "Google connection status could not be loaded." })
  }
}

/** DELETE ?companyId= forgets a company's Gmail connection. Open to the same people who may connect it. */
export async function DELETE(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    await authorizeSocial(request, companyId)
    await Promise.all(["GMAIL_REFRESH_TOKEN", "GMAIL_CONNECTED_EMAIL", "GMAIL_CONNECTED_AT", "GOOGLE_CALENDAR_CONNECTED"].map((name) => setCompanySecret(companyId, name, "")))
    return NextResponse.json({ ok: true })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
