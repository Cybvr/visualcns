import { NextResponse, type NextRequest } from "next/server"

import { readSocialNumbers } from "@/lib/server/social-analytics"
import { readSavedResult, saveResult } from "@/lib/server/saved-results"
import { authorizeSocial, companyAccountIds, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * GET ?companyId= the company's social numbers: followers, reach and
 * engagement for each account SocialAPI has a summary for (Instagram and
 * YouTube today), and likes, comments and shares on its recent posts.
 * They come from the last saved read; &refresh=1 reads them again.
 */

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db, role } = await authorizeSocial(request, companyId)
    // Connecting or removing an account changes this, so the saved numbers stop counting.
    const source = (await companyAccountIds(db, companyId)).map((account) => account.id).sort().join(",")
    if (request.nextUrl.searchParams.get("refresh") !== "1") {
      const saved = await readSavedResult<Awaited<ReturnType<typeof readSocialNumbers>>>(db, companyId, "social", source)
      // Numbers saved before accounts had a `name` are read again.
      if (saved?.result.accounts.every((account) => typeof account.name === "string")) return NextResponse.json({ ...saved.result, updatedAt: saved.updatedAt })
    }
    const result = await readSocialNumbers(db, companyId, role)
    // Nothing to show yet isn't worth keeping. `problem` is for managers only, so it's never saved.
    const worthSaving = result.posts.length > 0 || result.accounts.some((account) => account.available)
    const updatedAt = worthSaving ? await saveResult(db, companyId, "social", source, { ...result, accounts: result.accounts.map((account) => ({ ...account, problem: undefined })) }) : Date.now()
    return NextResponse.json({ ...result, updatedAt })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
