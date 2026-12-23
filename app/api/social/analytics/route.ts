import { NextResponse, type NextRequest } from "next/server"

import { readSocialNumbers } from "@/lib/server/social-analytics"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * GET ?companyId= the company's social numbers: followers, reach and
 * engagement for each account SocialAPI has a summary for (Instagram and
 * YouTube today), and likes, comments and shares on its recent posts.
 */

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db, role } = await authorizeSocial(request, companyId)
    return NextResponse.json(await readSocialNumbers(db, companyId, role))
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
