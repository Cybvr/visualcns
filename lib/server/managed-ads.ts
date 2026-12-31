import { createHash } from "node:crypto"

import { listOf, SocialApiError, text } from "@/lib/server/social-api"
import { zernio } from "@/lib/server/zernio"

/**
 * Google Ads accounts Zernio opens for companies without one of their own. Applying costs nothing.
 * Ads on them are paid from VisualCNS's Zernio balance, so nothing here starts an ad.
 */

type Row = Record<string, unknown>

/** The account Zernio opened for this company, or is opening, and whether its last application was turned down. */
export async function managedGoogleAds(profileId: string) {
  if (!profileId) return { account: null, rejected: false, applications: 0 }
  const [budget, businesses] = await Promise.all([
    zernio<{ accounts?: Row[] }>("/ads/managed-budget", { v2: true, query: { profileId, limit: "200" } }),
    zernio("/ads/managed-businesses", { v2: true, query: { profileId, limit: "100" } }).then(listOf),
  ])
  const newest = (a: Row, b: Row) => text(b.createdAt).localeCompare(text(a.createdAt))
  const businessOf = (item: Row) => businesses.find((business) => business.id === item.enrollmentId)
  const live = (budget.accounts ?? [])
    .filter((item) => item.platform === "googleads" && !["closed", "failed", "settling"].includes(text(item.state)) && businessOf(item)?.status !== "rejected")
    .sort(newest)[0]
  const last = [...businesses].sort(newest)[0]
  return {
    account: live ? { connectionId: text(live.accountId), ...describe(live, businessOf(live)) } : null,
    rejected: !live && last?.status === "rejected",
    applications: businesses.length,
  }
}

/** `open` once Google has made the account. The label says where it is until then, or what is wrong. */
function describe(account: Row, business: Row | undefined) {
  const question = business?.infoRequest as Row | null | undefined
  if (question && !question.answeredAt) return { open: false, label: "More information needed" }
  if (account.state === "requested" || account.state === "provisioning") return { open: false, label: account.waitingFor === "enrollment" ? "Waiting for approval" : "Opening your account" }
  if (account.state === "suspended") return { open: false, label: "Suspended by Google" }
  return { open: true, label: "" }
}

/** Applies for the company and its Google Ads account. */
export async function openGoogleAds(profileId: string, input: { legalName: string; website: string; country: string; timeZone: string; own: boolean }) {
  const { account, applications } = await managedGoogleAds(profileId)
  if (account) throw new SocialApiError("This company already has a Google Ads account.", 409)
  const body = { legalName: input.legalName, website: input.website, country: input.country, applyingFor: input.own ? "own" : "client", profileId, platform: "googleads", timeZone: input.timeZone }
  // The same application sent twice counts once; a new one after a refusal doesn't match the old.
  const key = createHash("sha256").update(JSON.stringify([body, applications])).digest("hex")
  await zernio("/ads/managed-onboardings", { v2: true, method: "POST", body, idempotencyKey: `google-ads-${key}` })
}
