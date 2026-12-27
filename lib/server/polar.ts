import { createHmac, timingSafeEqual } from "node:crypto"

// Legacy subscriptions and outstanding payments only.
export class PolarError extends Error {}

function base() {
  return process.env.POLAR_SERVER?.trim() === "sandbox" ? "https://sandbox-api.polar.sh/v1" : "https://api.polar.sh/v1"
}

function token() {
  const key = process.env.POLAR_ACCESS_TOKEN?.trim()
  if (!key) throw new PolarError("Dollar payments aren't set up yet. Please try again later.")
  return key
}

export async function polar<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${base()}${path}`, {
    method: init.method || "GET",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", Accept: "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  }).catch(() => null)
  if (!response) throw new PolarError("Couldn't reach Polar. Please try again.")
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = (payload as { detail?: unknown }).detail
    throw new PolarError(typeof detail === "string" ? detail : "Polar couldn't do that. Please try again.")
  }
  return payload as T
}

/** A link to Polar's customer portal, where a buyer manages or cancels their subscription. */
export async function polarPortal(customerId: string) {
  const session = await polar<{ customer_portal_url: string }>("/customer-sessions/", { method: "POST", body: { customer_id: customerId } })
  return session.customer_portal_url
}

/**
 * Polar signs webhooks the Standard Webhooks way: HMAC-SHA256 of
 * "{webhook-id}.{webhook-timestamp}.{body}", base64, sent as "v1,<signature>"
 * (several may be listed). Rejects anything over 5 minutes old.
 * Returns why it failed, or "" when the signature is good.
 */
export function polarSignatureProblem(rawBody: string, headers: Headers) {
  const secret = process.env.POLAR_WEBHOOK_SECRET?.trim().replace(/^["']|["']$/g, "")
  if (!secret) return "POLAR_WEBHOOK_SECRET isn't set"
  const id = headers.get("webhook-id") || ""
  const timestamp = headers.get("webhook-timestamp") || ""
  const signatures = headers.get("webhook-signature") || ""
  if (!id || !timestamp || !signatures) return "signature headers missing"
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return "timestamp too old"
  // Polar's SDK signs with the secret's text. A "whsec_" secret can also mean the
  // base64 key after the prefix (plain Standard Webhooks), so either is accepted.
  const keys = [Buffer.from(secret, "utf8")]
  if (secret.startsWith("whsec_")) keys.push(Buffer.from(secret.slice(6), "base64"))
  const expected = keys.map((key) => createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest("base64"))
  const matches = signatures.split(" ").some((entry) => {
    const [version, signature] = entry.split(",")
    return version === "v1" && expected.some((value) => signature?.length === value.length && timingSafeEqual(Buffer.from(signature), Buffer.from(value)))
  })
  return matches ? "" : "signature doesn't match POLAR_WEBHOOK_SECRET"
}
