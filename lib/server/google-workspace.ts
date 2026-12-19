import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"
import { isGoogleWorkspaceService, type GoogleWorkspaceService } from "@/lib/google-workspace"
import { exchangeCode, googleAccessTokenFromRefreshToken, googleAuthUrlForScopes, googleMarketingConfig, googleUserEmail } from "@/lib/server/google-marketing"
import { getCompanySecret, setCompanySecret } from "@/lib/server/platform-secrets"

export const WORKSPACE_COOKIE_PATH = "/api/google/callback"
export const WORKSPACE_STATE_COOKIE = "visualcns-google-workspace"
export const WORKSPACE_STATE_SECONDS = 600

const SCOPES = {
  drive: "https://www.googleapis.com/auth/drive.file",
  calendar: "https://www.googleapis.com/auth/calendar.events.owned.readonly",
}

type Connection = { refreshToken: string; email: string }
type State = { companyId: string; uid: string; service: GoogleWorkspaceService; returnTo: string; expires: number; nonce: string }

export function workspaceConfigured() {
  try {
    googleMarketingConfig()
    return true
  } catch {
    return false
  }
}

/** Google may redirect to www even when the connection started on the apex domain. */
export function workspaceCookieDomain(hostname: string) {
  const callback = new URL(googleMarketingConfig().redirectUri)
  const isVisualCns = (host: string) => host === "visualcns.com" || host.endsWith(".visualcns.com")
  return isVisualCns(hostname) && isVisualCns(callback.hostname) ? "visualcns.com" : undefined
}

function sign(payload: string) {
  return createHmac("sha256", googleMarketingConfig().clientSecret).update(`google-workspace:${payload}`).digest()
}

export function workspaceAuthorization(input: Omit<State, "expires" | "nonce">) {
  const payload = Buffer.from(JSON.stringify({
    ...input, expires: Date.now() + WORKSPACE_STATE_SECONDS * 1000, nonce: randomBytes(16).toString("hex"),
  })).toString("base64url")
  const state = `${payload}.${sign(payload).toString("base64url")}`
  return { url: googleAuthUrlForScopes([SCOPES[input.service]], state), state }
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

const secretName = (uid: string, service: GoogleWorkspaceService) => `GOOGLE_WORKSPACE_OAUTH_${service}_${uid}`

async function readWorkspaceConnection(companyId: string, uid: string, service: GoogleWorkspaceService) {
  const stored = await getCompanySecret(companyId, secretName(uid, service))
  return stored ? JSON.parse(stored) as Connection : null
}

export async function workspaceStatus(companyId: string, uid: string, service: GoogleWorkspaceService) {
  const connection = await readWorkspaceConnection(companyId, uid, service)
  return { connected: Boolean(connection), email: connection?.email || "", configured: workspaceConfigured() }
}

export async function workspaceAccessToken(companyId: string, uid: string, service: GoogleWorkspaceService) {
  const connection = await readWorkspaceConnection(companyId, uid, service)
  return connection ? googleAccessTokenFromRefreshToken(connection.refreshToken) : null
}

export function disconnectWorkspace(companyId: string, uid: string, service: GoogleWorkspaceService) {
  return setCompanySecret(companyId, secretName(uid, service), "")
}

export async function saveWorkspaceConnection(state: State, code: string) {
  const { db } = adminServices()
  const [account, company] = await Promise.all([
    db.collection("users").doc(state.uid).get(),
    db.collection("organizations").doc(state.companyId).get(),
  ])
  const user = account.data()
  if (!company.exists || !user?.role || (user.role !== "superadmin" && !worksAt(user, state.companyId))) {
    throw new Error("You no longer have access to this workspace.")
  }
  const tokens = await exchangeCode(code)
  if (!tokens.scope.split(" ").includes(SCOPES[state.service])) throw new Error("Approve access to finish connecting your Google account.")
  const email = await googleUserEmail(tokens.accessToken).catch(() => "")
  const connection: Connection = { refreshToken: tokens.refreshToken, email }
  await setCompanySecret(state.companyId, secretName(state.uid, state.service), JSON.stringify(connection))
}
