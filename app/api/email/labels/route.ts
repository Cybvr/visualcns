import { NextResponse } from "next/server"

import { resolveEmailCaller } from "@/lib/server/email-caller"
import {
  createGmailLabel,
  deleteGmailLabel,
  gmailReconnectRequired,
  hasStoredGmailConnection,
  listGmailLabels,
  updateGmailLabel,
} from "@/lib/server/google-gmail"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const caller = await resolveEmailCaller(request, params.get("companyId") || "")
  if ("error" in caller) return caller.error
  const { companyId } = caller

  const connected = await hasStoredGmailConnection(companyId || undefined)
  if (!connected) return NextResponse.json({ connected: false, labels: [] })
  // Company Google connections are send-only, so they have no Gmail labels to read.
  if (companyId) return NextResponse.json({ connected: true, labels: [] })

  try {
    const allLabels = await listGmailLabels(companyId || undefined)
    return NextResponse.json({
      connected: true,
      labels: allLabels.filter((label) => label.type === "user"),
    })
  } catch (error) {
    const reconnectRequired = gmailReconnectRequired(error)
    return NextResponse.json({
      connected: true,
      labels: [],
      reconnectRequired,
      warning: reconnectRequired
        ? "Your Google mailbox connection no longer works. Reconnect Google to load your labels."
        : error instanceof Error
          ? error.message
          : "Google labels could not be loaded.",
    })
  }
}

export async function POST(request: Request) {
  const payload = await request.json().catch(() => ({})) as {
    name?: string
    backgroundColor?: string
    textColor?: string
    companyId?: string
  }
  const caller = await resolveEmailCaller(request, payload.companyId || "")
  if ("error" in caller) return caller.error
  const { companyId } = caller
  if (companyId) return NextResponse.json({ error: "Company Gmail is send-only." }, { status: 403 })

  const name = typeof payload.name === "string" ? payload.name.trim() : ""
  if (!name || name.length > 100) {
    return NextResponse.json({ error: "Enter a label name (1–100 characters)." }, { status: 400 })
  }

  try {
    const label = await createGmailLabel(
      {
        name,
        backgroundColor: typeof payload.backgroundColor === "string" ? payload.backgroundColor : undefined,
        textColor: typeof payload.textColor === "string" ? payload.textColor : undefined,
      },
      companyId || undefined,
    )
    return NextResponse.json({ label }, { status: 201 })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google label could not be created." },
      { status: 502 },
    )
  }
}

export async function PATCH(request: Request) {
  const payload = await request.json().catch(() => ({})) as {
    id?: string
    name?: string
    backgroundColor?: string | null
    textColor?: string | null
    companyId?: string
  }
  const caller = await resolveEmailCaller(request, payload.companyId || "")
  if ("error" in caller) return caller.error
  const { companyId } = caller
  if (companyId) return NextResponse.json({ error: "Company Gmail is send-only." }, { status: 403 })

  const id = typeof payload.id === "string" ? payload.id.trim() : ""
  if (!id) return NextResponse.json({ error: "Label ID is required." }, { status: 400 })

  const name = typeof payload.name === "string" ? payload.name.trim() : undefined
  if (payload.name !== undefined && (!name || name.length > 100)) {
    return NextResponse.json({ error: "Enter a label name (1–100 characters)." }, { status: 400 })
  }

  try {
    const label = await updateGmailLabel(
      id,
      {
        ...(name !== undefined ? { name } : {}),
        ...(payload.backgroundColor !== undefined ? { backgroundColor: payload.backgroundColor } : {}),
        ...(payload.textColor !== undefined ? { textColor: payload.textColor } : {}),
      },
      companyId || undefined,
    )
    return NextResponse.json({ label })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google label could not be updated." },
      { status: 502 },
    )
  }
}

export async function DELETE(request: Request) {
  const params = new URL(request.url).searchParams
  const body = await request.json().catch(() => ({})) as { id?: string; companyId?: string }
  const companyIdParam = params.get("companyId") || body.companyId || ""
  const caller = await resolveEmailCaller(request, companyIdParam)
  if ("error" in caller) return caller.error
  const { companyId } = caller
  if (companyId) return NextResponse.json({ error: "Company Gmail is send-only." }, { status: 403 })

  const id = (params.get("id") || body.id || "").trim()
  if (!id) return NextResponse.json({ error: "Label ID is required." }, { status: 400 })

  try {
    await deleteGmailLabel(id, companyId || undefined)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google label could not be deleted." },
      { status: 502 },
    )
  }
}
