import { NextResponse, type NextRequest } from "next/server"

import { isOwnTool, OWN_TOOL_KEYS, type OwnKeysStatus } from "@/lib/own-keys"
import { checkOwnKey, readOwnKeys, saveOwnKey } from "@/lib/server/own-keys"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * An Enterprise company's own OpenAI, Exa, Firecrawl and Parallel keys.
 * - GET ?companyId=                                which are saved (last four characters only)
 * - POST { companyId, action: "save", tool, key }   tries the key, then saves it
 * - POST { companyId, action: "remove", tool }      deletes it
 */

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { role } = await authorizeSocial(request, companyId)
    const { enterprise, keys } = await readOwnKeys(companyId)
    const saved = Object.fromEntries(OWN_TOOL_KEYS.flatMap((tool) => (keys[tool] ? [[tool, keys[tool].slice(-4)]] : [])))
    const status: OwnKeysStatus = { canManage: role === "manager", enterprise, saved }
    return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    await authorizeSocial(request, companyId, { managerOnly: true })
    if (!isOwnTool(body.tool)) return NextResponse.json({ error: "Unknown tool." }, { status: 400 })

    // Removing always works, whatever plan the company is on now.
    if (body.action === "remove") {
      await saveOwnKey(companyId, body.tool, "")
      return NextResponse.json({ ok: true })
    }

    if (body.action === "save") {
      const { enterprise } = await readOwnKeys(companyId)
      if (!enterprise) return NextResponse.json({ error: "Using your own accounts is part of the Enterprise plans." }, { status: 402 })
      const key = typeof body.key === "string" ? body.key.trim() : ""
      if (!/^[\x21-\x7e]{16,400}$/.test(key)) return NextResponse.json({ error: "That doesn't look like a key. Copy it again and paste the whole thing." }, { status: 400 })
      const problem = await checkOwnKey(body.tool, key)
      if (problem) return NextResponse.json({ error: problem }, { status: 400 })
      await saveOwnKey(companyId, body.tool, key)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
