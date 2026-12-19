import { NextResponse, type NextRequest } from "next/server"

import { googleFailure, googleMarketingConfig } from "@/lib/server/google-marketing"
import { workspaceAccessToken } from "@/lib/server/google-workspace"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId") || ""
    const { uid } = await authorizeSocial(request, companyId)
    const token = await workspaceAccessToken(companyId, uid, "drive")
    if (!token) return NextResponse.json({ error: "Connect Google Drive in Plugins first.", connect: true }, { status: 409 })
    const developerKey = process.env.GOOGLE_PICKER_API_KEY?.trim()
    const appId = process.env.GOOGLE_PICKER_APP_ID?.trim() || googleMarketingConfig().clientId.match(/^\d+/)?.[0]
    if (!developerKey || !appId) {
      return NextResponse.json({ error: "File selection from Google Drive isn’t set up yet." }, { status: 503 })
    }
    return NextResponse.json({ token, developerKey, appId }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const social = socialFailure(error)
    const failure = social.status === 500 ? googleFailure(error) : social
    return NextResponse.json(failure.body, { status: failure.status })
  }
}
