import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

import { isGoogleWorkspaceService, type GoogleWorkspaceService } from "@/lib/google-workspace"
import { getCompanySecret, setCompanySecret } from "@/lib/server/platform-secrets"

export const WORKSPACE_CALLBACK = "/api/google/workspace/callback"
export const WORKSPACE_STATE_COOKIE = "visualcns-google-workspace"
export const WORKSPACE_STATE_SECONDS = 600

const SCOPES = {
  drive: "https://www.googleapis.com/auth/drive.readonly",
  calendar: "https://www.googleapis.com/auth/calendar.events.readonly",
}

const ENDPOINTS = {
  drive: "https://drivemcp.googleapis.com/mcp/v1",
  calendar: "https://calendarmcp.googleapis.com/mcp/v1",
}

type Connection = { refreshToken: string; email: string }
type State = { companyId: string; uid: string; service: GoogleWorkspaceService; returnTo: string; expires: number; nonce: string }

export function workspaceConfigured() {
  return Boolean(process.env.GOOGLE_WORKSPACE_AGENT_CLIENT_ID && process.env.GOOGLE_WORKSPACE_AGENT_CLIENT_SECRET)
}

function credentials() {
  if (!workspaceConfigured()) throw new Error("Google Workspace setup is incomplete on our side.")
  return {
    client_id: process.env.GOOGLE_WORKSPACE_AGENT_CLIENT_ID!,
    client_secret: process.env.GOOGLE_WORKSPACE_AGENT_CLIENT_SECRET!,
  }
}

function sign(payload: string) {
  return createHmac("sha256", credentials().client_secret).update(payload).digest()
}

export function workspaceAuthorization(input: Omit<State, "expires" | "nonce">, origin: string) {
  const payload = Buffer.from(JSON.stringify({
    ...input, expires: Date.now() + WORKSPACE_STATE_SECONDS * 1000, nonce: randomBytes(16).toString("hex"),
  })).toString("base64url")
  const state = `${payload}.${sign(payload).toString("base64url")}`
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.search = new URLSearchParams({
    client_id: credentials().client_id,
    redirect_uri: `${origin}${WORKSPACE_CALLBACK}`,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: `openid email ${SCOPES[input.service]}`,
    state,
  }).toString()
  return { url: url.href, state }
}

export function readWorkspaceState(value: string, cookie: string | undefined): State | null {
  if (!workspaceConfigured() || !value || value !== cookie) return null
  const [payload, signature] = value.split(".")
  if (!payload || !signature) return null
  const actual = Buffer.from(signature, "base64url")
  const expected = sign(payload)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null
  try {
    const state = JSON.parse(Buffer.from(payload, "base64url").toString()) as State
    return state.expires > Date.now() && isGoogleWorkspaceService(state.service) ? state : null
  } catch {
    return null
  }
}

const secretName = (uid: string, service: GoogleWorkspaceService) => `GOOGLE_WORKSPACE_${service}_${uid}`

async function readConnection(companyId: string, uid: string, service: GoogleWorkspaceService): Promise<Connection | null> {
  const stored = await getCompanySecret(companyId, secretName(uid, service))
  return stored ? JSON.parse(stored) as Connection : null
}

export async function workspaceStatus(companyId: string, uid: string, service: GoogleWorkspaceService) {
  const connection = await readConnection(companyId, uid, service)
  return { connected: Boolean(connection), email: connection?.email || "", configured: workspaceConfigured() }
}

export function disconnectWorkspace(companyId: string, uid: string, service: GoogleWorkspaceService) {
  return setCompanySecret(companyId, secretName(uid, service), "")
}

async function requestTokens(params: Record<string, string>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ ...credentials(), ...params }),
    signal: AbortSignal.timeout(12_000),
  })
  const data = await response.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; scope?: string }
  if (!response.ok || !data.access_token) throw new Error("Google access could not be refreshed. Connect your Google account again in Plugins.")
  return { ...data, access_token: data.access_token }
}

export async function saveWorkspaceConnection(state: State, code: string, origin: string) {
  const tokens = await requestTokens({ code, redirect_uri: `${origin}${WORKSPACE_CALLBACK}`, grant_type: "authorization_code" })
  if (!tokens.refresh_token || !tokens.scope?.split(" ").includes(SCOPES[state.service])) {
    throw new Error("Approve access to finish connecting your Google account.")
  }
  const profile = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    signal: AbortSignal.timeout(8_000),
  }).then((response) => response.json()).catch(() => ({})) as { email?: string }
  const connection: Connection = { refreshToken: tokens.refresh_token, email: profile.email || "" }
  await setCompanySecret(state.companyId, secretName(state.uid, state.service), JSON.stringify(connection))
}

type WorkspaceTool =
  | { service: "drive"; name: "search_files"; arguments: { query: string; pageSize: number; excludeContentSnippets: boolean } }
  | { service: "drive"; name: "read_file_content"; arguments: { fileId: string } }
  | { service: "calendar"; name: "list_events"; arguments: { startTime?: string; endTime?: string; pageSize: number; orderBy: string } }

type ToolResponse = {
  error?: unknown
  result?: { isError?: boolean; structuredContent?: unknown; content?: { type: string; text?: string }[] }
}

function toolResponse(body: string, eventStream: boolean): ToolResponse | undefined {
  if (!eventStream) return JSON.parse(body) as ToolResponse
  for (const event of body.split(/\r?\n\r?\n/)) {
    const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n")
    if (!data) continue
    try {
      const message = JSON.parse(data) as ToolResponse | null
      if (message?.result || message?.error) return message
    } catch {
      // Some event streams include a non-JSON termination marker.
    }
  }
}

export async function callWorkspaceTool(companyId: string, uid: string, tool: WorkspaceTool) {
  const connection = await readConnection(companyId, uid, tool.service)
  if (!connection) throw new Error("Connect your Google account for this workspace in Plugins first.")
  const tokens = await requestTokens({ refresh_token: connection.refreshToken, grant_type: "refresh_token" })
  const response = await fetch(ENDPOINTS[tool.service], {
    method: "POST",
    headers: { Authorization: `Bearer ${tokens.access_token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool.name, arguments: tool.arguments } }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error("Google couldn’t return the data. Check the connection in Plugins and try again.")
  const payload = toolResponse(await response.text(), Boolean(response.headers.get("content-type")?.includes("text/event-stream")))
  const result = payload?.result
  if (!result || result.isError || payload?.error) throw new Error("Google couldn’t complete that request.")
  const output = result.structuredContent === undefined
    ? result.content?.filter((item) => item.type === "text").map((item) => item.text).join("\n") ?? ""
    : JSON.stringify(result.structuredContent)
  return { source: tool.service === "drive" ? "Google Drive" : "Google Calendar", data: output.slice(0, 24_000), truncated: output.length > 24_000 }
}
