import { listOf, SocialApiError, text } from "@/lib/server/social-api"
import { zernio } from "@/lib/server/zernio"

/**
 * Google Ads accounts Zernio opens for a company, paid from VisualCNS's one Zernio balance.
 * The monthly limit asked for is kept in adAccounts/{companyId}, which only the server reads. Zernio
 * takes a limit only once the account exists, so until then it is `pending`.
 */

export type GoogleAdsAccount = {
  /** waiting: nothing to do. attention: `label` says what. on: ads can run. */
  state: "waiting" | "attention" | "on"
  label: string
  spentCents: number
  /** Null until Zernio holds a limit for the account. */
  limitCents: number | null
}

type SavedLimit = { limitCents: number; pending: boolean }
type Row = Record<string, unknown>

const limitDoc = (db: FirebaseFirestore.Firestore, companyId: string) => db.collection("adAccounts").doc(companyId)

export async function saveLimit(db: FirebaseFirestore.Firestore, companyId: string, limitCents: number, pending: boolean) {
  await limitDoc(db, companyId).set({ googleads: { limitCents, pending } }, { merge: true })
}

/** The company's current Google Ads account, and why its last application was turned down if it was. */
async function readAccount(profileId: string) {
  const [budget, businesses] = await Promise.all([
    zernio<{ accounts?: Row[] }>("/ads/managed-budget", { v2: true, query: { profileId, limit: "200" } }),
    zernio("/ads/managed-businesses", { v2: true, query: { profileId, limit: "100" } }).then(listOf),
  ])
  const newest = (a: Row, b: Row) => text(b.createdAt).localeCompare(text(a.createdAt))
  const all = (budget.accounts ?? []).filter((item) => item.platform === "googleads").sort(newest)
  const businessOf = (item: Row) => businesses.find((business) => business.id === item.enrollmentId)
  const live = all.find((item) => !["closed", "failed", "settling"].includes(text(item.state)) && businessOf(item)?.status !== "rejected") ?? null
  const last = [...businesses].sort(newest)[0]
  return {
    account: live,
    business: live ? businessOf(live) : undefined,
    rejected: !live && last?.status === "rejected",
    count: all.length,
  }
}

async function setLimit(account: Row, limitCents: number) {
  await zernio(`/ad-accounts/${encodeURIComponent(text(account.platformAdAccountId))}/monthly-cap`, {
    v2: true, method: "PATCH", body: { monthlyCapCents: limitCents }, idempotencyKey: crypto.randomUUID(),
    query: { connectionId: text(account.accountId) },
  })
}

/** Zernio can be given a limit once Google has made the account. */
const takesLimit = (account: Row) => Boolean(text(account.platformAdAccountId) && text(account.accountId))

function describe(account: Row, business: Row | undefined): Pick<GoogleAdsAccount, "state" | "label"> {
  const attention = (label: string) => ({ state: "attention" as const, label })
  const question = business?.infoRequest as Row | null | undefined
  if (question && !question.answeredAt) return attention("Zernio needs more information")
  if (account.state === "requested") {
    if (account.waitingFor === "funding") return attention("Add money to open")
    return { state: "waiting", label: account.waitingFor === "enrollment" ? "Waiting for approval" : "Opening" }
  }
  if (account.state === "suspended") return attention("Suspended by Google")
  const pause = account.pause as Row | null | undefined
  if (pause || account.state === "paused") {
    if (pause?.code === "customer_monthly_limit") return attention("Monthly limit reached")
    if (pause?.code === "low_balance" || pause?.code === "awaiting_first_funds") return attention("Add money to run ads")
    return attention("Paused")
  }
  return { state: "on", label: "On" }
}

/** Reads the account, and gives Zernio the monthly limit if it's still waiting to be set. */
export async function googleAdsAccount(db: FirebaseFirestore.Firestore, companyId: string, profileId: string) {
  if (!profileId) return { account: null, rejected: false }
  const { account, business, rejected } = await readAccount(profileId)
  if (!account) return { account: null, rejected }
  const saved = (await limitDoc(db, companyId).get()).data()?.googleads as SavedLimit | undefined
  let limitCents = typeof account.monthlyCapCents === "number" ? account.monthlyCapCents : null
  if (saved?.pending && takesLimit(account)) {
    try {
      await setLimit(account, saved.limitCents)
      await saveLimit(db, companyId, saved.limitCents, false)
      limitCents = saved.limitCents
    } catch (error) {
      console.error("Google Ads monthly limit could not be set", companyId, error)
    }
  }
  const status = describe(account, business)
  const result: GoogleAdsAccount = {
    ...(status.state === "on" && limitCents === null ? { state: "attention" as const, label: "No monthly limit set" } : status),
    spentCents: Number(account.spendMonthCents) || 0,
    limitCents: limitCents ?? (saved?.pending && !takesLimit(account) ? saved.limitCents : null),
  }
  return { account: result, rejected: false }
}

export async function changeGoogleAdsLimit(db: FirebaseFirestore.Firestore, companyId: string, profileId: string, limitCents: number) {
  const { account } = profileId ? await readAccount(profileId) : { account: null }
  if (!account) throw new SocialApiError("This company has no Google Ads account yet.", 404)
  const ready = takesLimit(account)
  if (ready) await setLimit(account, limitCents)
  await saveLimit(db, companyId, limitCents, !ready)
}

/** Applies to Zernio for the business and its Google Ads account. Nothing is spent by this. */
export async function openGoogleAds(db: FirebaseFirestore.Firestore, companyId: string, profileId: string, input: { legalName: string; website: string; timeZone: string; limitCents: number; own: boolean }) {
  const { account, count } = await readAccount(profileId)
  if (account) throw new SocialApiError("This company already has a Google Ads account.", 409)
  // Saved first, so an account can never open without a limit waiting for it.
  await saveLimit(db, companyId, input.limitCents, true)
  const body = { legalName: input.legalName, website: input.website, applyingFor: input.own ? "own" : "client", profileId, platform: "googleads", timeZone: input.timeZone }
  // The same application sent twice counts once; a new one after a closed account doesn't match the old.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([body, count])))
  await zernio("/ads/managed-onboardings", { v2: true, method: "POST", body, idempotencyKey: `google-ads-${Buffer.from(digest).toString("hex")}` })
}

/** Every company whose limit is still waiting for its account to open. */
export async function applyWaitingLimits(db: FirebaseFirestore.Firestore) {
  const waiting = await db.collection("adAccounts").where("googleads.pending", "==", true).get()
  let failed = 0
  for (const doc of waiting.docs) {
    try {
      const org = (await db.collection("organizations").doc(doc.id).get()).data()
      await googleAdsAccount(db, doc.id, text(org?.zernioProfileId))
    } catch (error) {
      console.error("Google Ads account could not be checked", doc.id, error)
      failed++
    }
  }
  return { checked: waiting.size, failed }
}
