import { createHmac, timingSafeEqual } from "node:crypto"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { decryptSecret, encryptSecret } from "@/lib/server/platform-secrets"
import { SITE_ORIGIN } from "@/lib/server/email-branding"

/*
 * Google connections for Marketing: Analytics (GA4), Search Console and Ads.
 * Each company signs in with Google once; we keep the refresh token (encrypted)
 * and the one property, site or account they picked. GA4 and Search Console
 * read live numbers from here. Ads lists the accounts the sign-in can see; live
 * spend needs a Google Ads developer token, added later.
 *
 * One OAuth client is shared with the mailbox flow (GOOGLE_GMAIL_CLIENT_ID/
 * SECRET), with a marketing-specific override if set. The redirect URI below
 * must be allowed in the Google Cloud console.
 */

export type GoogleService = "ga4" | "searchConsole" | "googleAds"

export const GOOGLE_SERVICES: GoogleService[] = ["ga4", "searchConsole", "googleAds"]

const SCOPES: Record<GoogleService, string[]> = {
  ga4: ["https://www.googleapis.com/auth/analytics.readonly"],
  searchConsole: ["https://www.googleapis.com/auth/webmasters.readonly"],
  googleAds: ["https://www.googleapis.com/auth/adwords"],
}

const GOOGLE_ADS_API_VERSION = "v18"

export class GoogleRefused extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export function googleMarketingConfig() {
  const clientId = (process.env.GOOGLE_MARKETING_CLIENT_ID || process.env.GOOGLE_GMAIL_CLIENT_ID || "").trim()
  const clientSecret = (process.env.GOOGLE_MARKETING_CLIENT_SECRET || process.env.GOOGLE_GMAIL_CLIENT_SECRET || "").trim()
  if (!clientId || !clientSecret) throw new GoogleRefused("Google connections aren't set up yet. Add a Google OAuth client.", 503)
  return {
    clientId,
    clientSecret,
    redirectUri: process.env.GOOGLE_MARKETING_REDIRECT_URI?.trim() || `${SITE_ORIGIN}/api/google/callback`,
  }
}

export function googleMarketingConfigured() {
  return Boolean((process.env.GOOGLE_MARKETING_CLIENT_ID || process.env.GOOGLE_GMAIL_CLIENT_ID || "").trim())
}

/** The sign-in link Google shows. `scopes` is one service's read scope plus the basics for the account email. */
export function googleAuthUrl(service: GoogleService, state: string) {
  return googleAuthUrlForScopes(SCOPES[service], state, true)
}

export function googleAuthUrlForScopes(scopes: string[], state: string, includeGrantedScopes = false) {
  const config = googleMarketingConfig()
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.searchParams.set("client_id", config.clientId)
  url.searchParams.set("redirect_uri", config.redirectUri)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("access_type", "offline")
  url.searchParams.set("prompt", "consent")
  url.searchParams.set("include_granted_scopes", String(includeGrantedScopes))
  url.searchParams.set("scope", ["openid", "email", ...scopes].join(" "))
  url.searchParams.set("state", state)
  return url.toString()
}

// The sign-in link carries who started it and which service, signed so the callback can trust it.
const STATE_KEY = process.env.GOOGLE_MARKETING_CLIENT_SECRET || process.env.GOOGLE_GMAIL_CLIENT_SECRET || process.env.AGENCY_SECRETS_KEY || "visualhq-google-marketing"
const STATE_TTL_MS = 30 * 60 * 1000

export type GoogleState = { companyId: string; uid: string; service: GoogleService; returnTo: string; at: number }

export function signGoogleState(state: Omit<GoogleState, "at">) {
  const payload = Buffer.from(JSON.stringify({ ...state, at: Date.now() })).toString("base64url")
  const signature = createHmac("sha256", STATE_KEY).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

export function readGoogleState(value: string): GoogleState | null {
  const [payload, signature] = value.split(".")
  if (!payload || !signature) return null
  const expected = createHmac("sha256", STATE_KEY).update(payload).digest("base64url")
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
  try {
    const state = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as GoogleState
    if (!GOOGLE_SERVICES.includes(state.service)) return null
    return Date.now() - state.at < STATE_TTL_MS ? state : null
  } catch {
    return null
  }
}

// --- Tokens -------------------------------------------------------------

export async function exchangeCode(code: string) {
  const config = googleMarketingConfig()
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri, grant_type: "authorization_code" }),
    cache: "no-store",
  })
  const tokens = (await response.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error_description?: string; error?: string }
  if (!response.ok || !tokens.refresh_token) throw new GoogleRefused(tokens.error_description || tokens.error || "Google didn't return a refresh token. Try again and allow access.", 502)
  return { accessToken: tokens.access_token || "", refreshToken: tokens.refresh_token, scope: tokens.scope || "" }
}

export async function googleAccessTokenFromRefreshToken(refreshToken: string) {
  const config = googleMarketingConfig()
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }),
    cache: "no-store",
  })
  const result = (await response.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string }
  if (!response.ok || !result.access_token) {
    // invalid_grant means the person removed our access on their side.
    const reconnect = result.error === "invalid_grant"
    throw new GoogleRefused(reconnect ? "Google access was removed. Connect again." : result.error_description || result.error || "Google sign-in could not be refreshed.", reconnect ? 409 : 502)
  }
  return result.access_token
}

export async function googleUserEmail(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" })
  const data = (await response.json().catch(() => ({}))) as { email?: string }
  return data.email || ""
}

// --- Stored connections (per company) -----------------------------------

export type StoredGoogleConnection = {
  email: string
  refreshToken: string // encrypted
  resourceId?: string
  resourceLabel?: string
  scope?: string
  connectedBy?: string
  connectedAt?: unknown
  updatedAt?: unknown
}

export type GoogleConnectionView = {
  service: GoogleService
  connected: boolean
  email?: string
  resourceId?: string
  resourceLabel?: string
}

const orgRef = (companyId: string) => adminServices().db.collection("organizations").doc(companyId)

export async function readGoogleConnections(companyId: string): Promise<Record<string, StoredGoogleConnection>> {
  const data = (await orgRef(companyId).get()).data()
  return (data?.marketingGoogle ?? {}) as Record<string, StoredGoogleConnection>
}

export function connectionView(service: GoogleService, stored?: StoredGoogleConnection): GoogleConnectionView {
  if (!stored?.refreshToken) return { service, connected: false }
  return { service, connected: true, email: stored.email, resourceId: stored.resourceId, resourceLabel: stored.resourceLabel }
}

export async function saveGoogleConnection(companyId: string, service: GoogleService, input: { email: string; refreshToken: string; scope: string; connectedBy: string }) {
  await orgRef(companyId).set({
    marketingGoogle: {
      [service]: {
        email: input.email,
        refreshToken: encryptSecret(input.refreshToken),
        scope: input.scope,
        connectedBy: input.connectedBy,
        resourceId: FieldValue.delete(),
        resourceLabel: FieldValue.delete(),
        connectedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
    },
  }, { merge: true })
}

export async function setGoogleResource(companyId: string, service: GoogleService, resourceId: string, resourceLabel: string) {
  await orgRef(companyId).set({
    marketingGoogle: { [service]: { resourceId, resourceLabel, updatedAt: FieldValue.serverTimestamp() } },
  }, { merge: true })
}

export async function disconnectGoogle(companyId: string, service: GoogleService) {
  await orgRef(companyId).set({ marketingGoogle: { [service]: FieldValue.delete() } }, { merge: true })
}

/** A fresh access token for a company's service, or throws GoogleRefused (409 when a reconnect is needed). */
async function accessTokenFor(companyId: string, service: GoogleService) {
  const stored = (await readGoogleConnections(companyId))[service]
  const refreshToken = stored?.refreshToken ? decryptSecret(stored.refreshToken) : ""
  if (!refreshToken) throw new GoogleRefused("Not connected to Google yet.", 409)
  return googleAccessTokenFromRefreshToken(refreshToken)
}

// --- Account lists ------------------------------------------------------

export type ResourceOption = { id: string; label: string }

/** GA4 properties the sign-in can see, as { id: "properties/123", label: "Account · Property" }. */
export async function ga4Properties(companyId: string): Promise<ResourceOption[]> {
  const token = await accessTokenFor(companyId, "ga4")
  const options: ResourceOption[] = []
  let pageToken = ""
  do {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries")
    url.searchParams.set("pageSize", "200")
    if (pageToken) url.searchParams.set("pageToken", pageToken)
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
    const data = (await response.json().catch(() => ({}))) as { error?: { message?: string }; nextPageToken?: string; accountSummaries?: Array<{ displayName?: string; propertySummaries?: Array<{ property?: string; displayName?: string }> }> }
    if (!response.ok) throw new GoogleRefused(`Couldn't list your Analytics properties. ${data.error?.message || ""}`.trim(), 502)
    for (const account of data.accountSummaries ?? []) {
      for (const property of account.propertySummaries ?? []) {
        if (property.property) options.push({ id: property.property, label: [account.displayName, property.displayName].filter(Boolean).join(" · ") || property.property })
      }
    }
    pageToken = data.nextPageToken || ""
  } while (pageToken)
  return options
}

/** Search Console sites the sign-in can see, as { id: siteUrl, label: siteUrl }. */
export async function searchConsoleSites(companyId: string): Promise<ResourceOption[]> {
  const token = await accessTokenFor(companyId, "searchConsole")
  const response = await fetch("https://www.googleapis.com/webmasters/v3/sites", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
  const data = (await response.json().catch(() => ({}))) as {
    siteEntry?: Array<{ siteUrl?: string; permissionLevel?: string }>
    error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] }
  }
  if (!response.ok) {
    const reasons = [...(data.error?.errors ?? []), ...(data.error?.details ?? [])].map((item) => item.reason)
    console.warn("Search Console website lookup failed", { status: response.status, reasons })
    if (reasons.includes("SERVICE_DISABLED") || reasons.includes("accessNotConfigured")) {
      throw new GoogleRefused("Google Search Console setup is incomplete on our side.", 503)
    }
    if (response.status === 429 || reasons.includes("rateLimitExceeded") || reasons.includes("userRateLimitExceeded")) {
      throw new GoogleRefused("Google is receiving too many requests. Try again in a few minutes.", 429)
    }
    if (response.status === 401 || response.status === 403) {
      throw new GoogleRefused("Google didn’t give us access to your websites. Reconnect with the account you use for Search Console.", 409)
    }
    throw new GoogleRefused("Google didn’t send us your website list. Try again in a moment.", 502)
  }
  return (data.siteEntry ?? [])
    .filter((entry) => entry.siteUrl && entry.permissionLevel !== "siteUnverifiedUser")
    .map((entry) => ({ id: entry.siteUrl as string, label: (entry.siteUrl as string).replace(/^sc-domain:/, "") }))
}

/** Google Ads accounts the sign-in can see. Needs a developer token; returns [] with a reason when it's missing. */
export async function adsAccounts(companyId: string): Promise<{ options: ResourceOption[]; note?: string }> {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim()
  if (!developerToken) return { options: [], note: "Ads accounts list once a Google Ads developer token is added." }
  const token = await accessTokenFor(companyId, "googleAds")
  const response = await fetch(`https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers:listAccessibleCustomers`, {
    headers: { Authorization: `Bearer ${token}`, "developer-token": developerToken },
    cache: "no-store",
  })
  const data = (await response.json().catch(() => ({}))) as { resourceNames?: string[] }
  if (!response.ok) return { options: [], note: "Couldn't list Ads accounts. Check the developer token." }
  const options = (data.resourceNames ?? []).map((name) => {
    const id = name.replace("customers/", "")
    const pretty = id.length === 10 ? `${id.slice(0, 3)}-${id.slice(3, 6)}-${id.slice(6)}` : id
    return { id, label: pretty }
  })
  return { options }
}

export async function resourceOptions(companyId: string, service: GoogleService): Promise<{ options: ResourceOption[]; note?: string }> {
  if (service === "ga4") return { options: await ga4Properties(companyId) }
  if (service === "searchConsole") return { options: await searchConsoleSites(companyId) }
  return adsAccounts(companyId)
}

// --- Live summaries -----------------------------------------------------

export type GoogleSummary = { label: string; value: string }[]

/** A company's selected GA4 property is always resolved on the server. */
export type ReportPeriod = 7 | 30 | 90 | { start: string; end: string }

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

/** Resolves a period to GA4 date ranges, with the previous period of the same length. */
function reportRanges(period: ReportPeriod) {
  if (typeof period === "number") return { days: period, range: { startDate: `${period}daysAgo`, endDate: "yesterday" }, previous: { startDate: `${period * 2}daysAgo`, endDate: `${period + 1}daysAgo` } }
  const start = new Date(`${period.start}T00:00:00Z`), end = new Date(`${period.end}T00:00:00Z`)
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  const prevEnd = new Date(start.getTime() - 86_400_000), prevStart = new Date(prevEnd.getTime() - (days - 1) * 86_400_000)
  return { days, range: { startDate: period.start, endDate: period.end }, previous: { startDate: isoDay(prevStart), endDate: isoDay(prevEnd) } }
}

export async function ga4WebsiteReport(companyId: string, period: ReportPeriod) {
  const stored = (await readGoogleConnections(companyId)).ga4
  if (!stored?.refreshToken || !stored.resourceId) throw new GoogleRefused("Connect Google Analytics to see your website traffic.", 409)
  if (!/^properties\/\d+$/.test(stored.resourceId)) throw new GoogleRefused("The selected Analytics property is invalid.", 409)
  const token = await accessTokenFor(companyId, "ga4")
  const { days, range, previous: previousRange } = reportRanges(period)
  const metrics = [{ name: "totalUsers" }, { name: "screenPageViews" }, { name: "keyEvents" }]
  const report = (dimensions: string[], requestedMetrics = metrics) => ({ dateRanges: [range], dimensions: dimensions.map((name) => ({ name })), metrics: requestedMetrics, limit: "10" })
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/${stored.resourceId}:batchRunReports`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ requests: [
      { dateRanges: [range, previousRange], metrics },
      { ...report(["date"], [{ name: "totalUsers" }]), limit: String(days), orderBys: [{ dimension: { dimensionName: "date" } }] },
      { ...report(["sessionDefaultChannelGroup"], [{ name: "sessions" }]), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: "5" },
      { ...report(["pagePath"], [{ name: "screenPageViews" }]), orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: "5" },
    ] }),
  })
  type Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }
  const data = await response.json().catch(() => ({})) as { reports?: { rows?: Row[] }[]; error?: { status?: string; message?: string } }
  if (!response.ok || !data.reports) {
    console.error("Google Analytics Data API report failed", { status: response.status, googleStatus: data.error?.status, message: data.error?.message })
    if (data.error?.message?.includes("SERVICE_DISABLED") || /API has not been used|API is disabled/i.test(data.error?.message || "")) {
      throw new GoogleRefused("Google Analytics Data API is disabled for the connected Google Cloud project. Enable it, then try again.", 502)
    }
    if (response.status === 403) throw new GoogleRefused("Google denied access to this report. Check the connected account's access to the selected property and that the Analytics Data API is enabled.", 502)
    throw new GoogleRefused("Couldn't load website analytics. The server logs contain Google's error details.", 502)
  }
  const rows = (index: number) => data.reports?.[index]?.rows ?? []
  const totals = rows(0)
  const values = (row?: Row) => (row?.metricValues ?? []).map((v) => Number(v.value || 0))
  const current = totals.find((row) => row.dimensionValues?.[0]?.value === "date_range_0") ?? totals[0]
  const previous = totals.find((row) => row.dimensionValues?.[0]?.value === "date_range_1") ?? totals[1]
  const list = (index: number) => rows(index).map((row) => ({ label: row.dimensionValues?.[0]?.value || "Unknown", value: Number(row.metricValues?.[0]?.value || 0) }))
  return { property: stored.resourceLabel || stored.resourceId, days, startDate: range.startDate, endDate: range.endDate, current: values(current), previous: values(previous), daily: list(1), sources: list(2), pages: list(3) }
}

/** Sessions, users and conversions over the last 28 days for the chosen GA4 property. */
export async function ga4Summary(companyId: string, propertyId: string): Promise<GoogleSummary> {
  const token = await accessTokenFor(companyId, "ga4")
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/${propertyId}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dateRanges: [{ startDate: "28daysAgo", endDate: "today" }], metrics: [{ name: "sessions" }, { name: "totalUsers" }, { name: "conversions" }] }),
    cache: "no-store",
  })
  const data = (await response.json().catch(() => ({}))) as { rows?: Array<{ metricValues?: Array<{ value?: string }> }> }
  if (!response.ok) throw new GoogleRefused("Couldn't read Analytics numbers.", 502)
  const values = data.rows?.[0]?.metricValues ?? []
  const number = (index: number) => Number(values[index]?.value ?? 0).toLocaleString("en-US")
  return [
    { label: "Sessions (28d)", value: number(0) },
    { label: "Users (28d)", value: number(1) },
    { label: "Conversions (28d)", value: number(2) },
  ]
}

type SearchConsoleRow = { keys?: string[]; clicks?: number; impressions?: number; position?: number }

/** Search performance and top results over the last 28 days. */
async function searchConsoleReport(companyId: string, siteUrl: string) {
  const token = await accessTokenFor(companyId, "searchConsole")
  const now = Date.now()
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString().slice(0, 10)
  const dates = { startDate: daysAgo(28), endDate: daysAgo(1) }
  async function read(dimensions: ("query" | "page")[], rowLimit: number): Promise<SearchConsoleRow[]> {
    const response = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...dates, dimensions, rowLimit }),
      cache: "no-store",
    })
    if (!response.ok) throw new GoogleRefused("Couldn't load your Google Search performance.", 502)
    const data = await response.json() as { rows?: SearchConsoleRow[] }
    return data.rows ?? []
  }
  const [[totals = {}], queries, pages] = await Promise.all([read([], 1), read(["query"], 10), read(["page"], 10)])
  const results = (rows: SearchConsoleRow[]) => rows.flatMap((row) => {
    const label = row.keys?.[0]
    return label ? [{ label, clicks: row.clicks ?? 0, impressions: row.impressions ?? 0 }] : []
  })
  return {
    summary: [
      { label: "Clicks", value: (totals.clicks ?? 0).toLocaleString("en-US") },
      { label: "Impressions", value: (totals.impressions ?? 0).toLocaleString("en-US") },
      { label: "Average position", value: totals.position?.toFixed(1) ?? "—" },
    ],
    queries: results(queries),
    pages: results(pages),
  }
}

export async function serviceSummary(companyId: string, service: GoogleService) {
  const stored = (await readGoogleConnections(companyId))[service]
  if (!stored?.resourceId) return { summary: [] }
  if (service === "ga4") return { summary: await ga4Summary(companyId, stored.resourceId) }
  if (service === "searchConsole") return searchConsoleReport(companyId, stored.resourceId)
  return { summary: [], note: "Ads spend turns on once a Google Ads developer token is added." }
}

export function googleFailure(error: unknown) {
  if (error instanceof GoogleRefused) return { body: { error: error.message, reconnect: error.status === 409 }, status: error.status >= 500 ? 502 : error.status }
  console.error("Google marketing request failed", error)
  return { body: { error: "Something went wrong with Google. Please try again." }, status: 500 }
}
