import { listOf, SocialApiError, text } from "@/lib/server/social-api"

/**
 * Zernio (zernio.com): connects a company's own Meta and Google ad accounts, and opens Google Ads accounts for companies without one.
 * Each company gets its own Zernio profile; its ad accounts live there.
 * The key stays on the server.
 */

const BASE_URL = "https://zernio.com/api/v1"
/** The newer API. Same key and profiles; the accounts Zernio opens are only here. */
const V2_URL = "https://api.zernio.com/v2"

/** Set ZERNIO_API_KEY in the hosting environment, like the site's other keys. */
export async function zernioKey() {
  return process.env.ZERNIO_API_KEY || ""
}

/** Calls Zernio with the platform's key. Throws SocialApiError with Zernio's own message. */
export async function zernio<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string>; v2?: boolean; idempotencyKey?: string } = {}): Promise<T> {
  const key = await zernioKey()
  if (!key) throw new SocialApiError("Ads aren't set up yet.", 503, "not_configured")
  const url = new URL(`${init.v2 ? V2_URL : BASE_URL}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) if (value) url.searchParams.set(name, value)
  const response = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  }).catch(() => null)
  if (!response) throw new SocialApiError("Couldn't reach Zernio. Please try again.", 502)
  const data = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) {
    // v2 puts everything under `error`; v1 has it at the top, with `error` as the message.
    const failure = data.error && typeof data.error === "object" ? data.error as Record<string, unknown> : data
    const message = typeof data.error === "string" ? data.error : typeof failure.message === "string" ? failure.message : "Zernio refused the request."
    const error = new SocialApiError(message, response.status, typeof failure.code === "string" ? failure.code : "")
    ;(error as SocialApiError & { details?: unknown }).details = failure.details
    throw error
  }
  return data as T
}

/** A Zernio record's id: `_id` on v1 records, `id` on some. */
export function zernioId(record: Record<string, unknown> | undefined) {
  const value = record?._id ?? record?.id
  return typeof value === "string" ? value : ""
}

/** Makes the company's Zernio profile once, keyed by the company id, and remembers it. */
export async function ensureProfile(db: FirebaseFirestore.Firestore, companyId: string, org: Record<string, unknown>) {
  const saved = text(org.zernioProfileId)
  if (saved) return saved
  let profileId = ""
  try {
    const created = await zernio<{ profile?: Record<string, unknown> }>("/profiles", { method: "POST", body: { name: `${text(org.name) || "Company"} (${companyId.slice(0, 6)})`, externalId: companyId } })
    profileId = zernioId(created.profile)
  } catch (error) {
    const details = (error as { details?: Record<string, unknown> }).details
    profileId = text(details?.existingProfileId)
    if (!profileId) {
      const found = listOf(await zernio("/profiles", { query: { externalId: companyId } }))
      profileId = zernioId(found[0])
    }
    if (!profileId) throw error
  }
  await db.collection("organizations").doc(companyId).set({ zernioProfileId: profileId }, { merge: true })
  return profileId
}
