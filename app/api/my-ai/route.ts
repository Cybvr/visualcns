import { NextResponse, type NextRequest } from "next/server"

import { isMyAi, MY_AI_KEYS, type MyAiStatus } from "@/lib/my-ai"
import { BRAIN_MODELS } from "@/lib/server/gaia-brain"
import { allowMyAi, checkMyAi, readMyAi, removeMyAi, saveMyAi, startUsingMyAi as startUsing } from "@/lib/server/my-ai"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * The signed-in person's own AI for their Gaia chats.
 * - GET ?companyId=                               what's saved (last four characters only) and in use
 * - POST { companyId, action: "save", ai, key }    tries the key, saves it and starts using it
 * - POST { companyId, action: "use", ai }          switches to a saved one, or to VisualCNS's with ai ""
 * - POST { companyId, action: "remove", ai }       deletes the key
 * - POST { companyId, action: "allow", allowed }   company admins: whether the team can use their own here
 */

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { uid, role } = await authorizeSocial(request, companyId)
    const { keys, using, allowed } = await readMyAi(uid, companyId)
    const saved = Object.fromEntries(MY_AI_KEYS.flatMap((ai) => (keys[ai] ? [[ai, keys[ai].slice(-4)]] : [])))
    const status: MyAiStatus = { saved, using, allowed, canManage: role === "manager", models: BRAIN_MODELS }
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
    const { uid } = await authorizeSocial(request, companyId, { managerOnly: body.action === "allow" })

    if (body.action === "allow") {
      if (typeof body.allowed !== "boolean") return NextResponse.json({ error: "Choose on or off." }, { status: 400 })
      await allowMyAi(companyId, body.allowed)
      return NextResponse.json({ ok: true })
    }

    if (body.action === "use" && body.ai === "") {
      await startUsing(uid, "")
      return NextResponse.json({ ok: true })
    }

    if (!isMyAi(body.ai)) return NextResponse.json({ error: "Unknown AI." }, { status: 400 })

    // Removing always works, even while the company has these turned off.
    if (body.action === "remove") {
      await removeMyAi(uid, body.ai)
      return NextResponse.json({ ok: true })
    }

    const { keys, allowed } = await readMyAi(uid, companyId)
    if (!allowed) return NextResponse.json({ error: "Your company has turned this off." }, { status: 403 })

    if (body.action === "use") {
      if (!keys[body.ai]) return NextResponse.json({ error: "Connect it first." }, { status: 400 })
      await startUsing(uid, body.ai)
      return NextResponse.json({ ok: true })
    }

    if (body.action === "save") {
      const key = typeof body.key === "string" ? body.key.trim() : ""
      if (!/^[\x21-\x7e]{16,400}$/.test(key)) return NextResponse.json({ error: "That doesn't look like a key. Copy it again and paste the whole thing." }, { status: 400 })
      const problem = await checkMyAi(body.ai, key)
      if (problem) return NextResponse.json({ error: problem }, { status: 400 })
      await saveMyAi(uid, body.ai, key)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
