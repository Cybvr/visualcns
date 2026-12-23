import { getPlatformSecret } from "@/lib/server/platform-secrets"
import { SocialApiError } from "@/lib/server/social-api"

/**
 * Zernio (zernio.com): runs Meta ads for a company's own ad account.
 * Each company gets its own Zernio profile; its Meta Ads connection lives there.
 * The key stays on the server.
 */

const BASE_URL = "https://zernio.com/api/v1"

export async function zernioKey() {
  return getPlatformSecret("ZERNIO_API_KEY", process.env.ZERNIO_API_KEY || "")
}

/** Calls Zernio with the platform's key. Throws SocialApiError with Zernio's own message. */
export async function zernio<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string> } = {}): Promise<T> {
  const key = await zernioKey()
  if (!key) throw new SocialApiError("Meta Ads isn't set up yet.", 503, "not_configured")
  const url = new URL(`${BASE_URL}${path}`)
  for (const [name, value] of Object.entries(init.query ?? {})) if (value) url.searchParams.set(name, value)
  const response = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  }).catch(() => null)
  if (!response) throw new SocialApiError("Couldn't reach Zernio. Please try again.", 502)
  const data = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) {
    const message = typeof data.error === "string" ? data.error : typeof data.message === "string" ? data.message : "Zernio refused the request."
    const error = new SocialApiError(message, response.status, typeof data.code === "string" ? data.code : "")
    ;(error as SocialApiError & { details?: unknown }).details = data.details
    throw error
  }
  return data as T
}

/** A Zernio record's id: `_id` on v1 records, `id` on some. */
export function zernioId(record: Record<string, unknown> | undefined) {
  const value = record?._id ?? record?.id
  return typeof value === "string" ? value : ""
}
