import { listOf, text } from "@/lib/server/social-api"
import { zernio, zernioId } from "@/lib/server/zernio"

/** The company's Meta Ads connection on its Zernio profile, if any. */
export async function metaAdsConnection(org: Record<string, unknown>) {
  const profileId = text(org.zernioProfileId)
  if (!profileId) return null
  const accounts = listOf(await zernio("/accounts", { query: { profileId, platform: "metaads" } }))
  const account = accounts.find((item) => text(item.platform) === "metaads" && item.isActive !== false) ?? null
  return account ? { id: zernioId(account), name: text(account.displayName) || text(account.username) || "Meta Ads" } : null
}

const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "")

/**
 * The one ad account whose results are the company's. A Meta sign-in can bring several, such as
 * an agency's own beside its client's, so the one from the business with the company's name wins.
 * `brand` is that business's name. Null when there is no ad account.
 */
export async function companyAdAccount(connectionId: string, companyName: string) {
  const all = listOf(await zernio("/ads/accounts", { query: { accountId: connectionId } }))
    .filter((item) => text(item.id) && item.selected !== false)
    .map((item) => ({ id: text(item.id), name: text(item.name), brand: text(item.businessName) || text(item.name) }))
  const company = plain(companyName)
  const matches = (value: string) => Boolean(company && plain(value)) && (plain(value).includes(company) || company.includes(plain(value)))
  return all.find((item) => plain(item.brand) === company) ?? all.find((item) => matches(item.brand) || matches(item.name)) ?? all[0] ?? null
}

/** Zernio lists come back under one key or another; the first array found is the list. */
function rowsOf(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[]
  if (value && typeof value === "object") for (const item of Object.values(value)) if (Array.isArray(item)) return item as Record<string, unknown>[]
  return []
}

const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0

/**
 * One ad account's results for the last days, from Zernio's synced daily rows, added up in the account's main currency.
 * `days` counts the rows, so 0 means no ads ran. Throws when Zernio can't be read, so that is never taken for no ads.
 * `before` moves the days back, for the period before.
 * Reach isn't added, since it only de-duplicates within a day.
 */
export async function metaAdsNumbers(accountId: string, adAccountId: string, days = 30, before = 0) {
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)
  const result = await zernio("/ads/timeline", { query: { accountId, adAccountId, fromDate: day(before + days - 1), toDate: day(before) } })
  const rows = rowsOf(result)
  if (!rows.length) return { currency: "", spend: 0, impressions: 0, clicks: 0, conversions: 0, days: 0, daily: [] as { date: string; spend: number }[] }
  // A day can have one row per currency; keep the one most rows use.
  const currencies = rows.map((row) => text(row.currency)).filter(Boolean)
  const currency = currencies.sort((a, b) => currencies.filter((c) => c === b).length - currencies.filter((c) => c === a).length)[0] || ""
  const kept = currency ? rows.filter((row) => text(row.currency) === currency) : rows
  const spent = new Map<string, number>()
  for (const row of kept) spent.set(text(row.date).slice(0, 10), (spent.get(text(row.date).slice(0, 10)) ?? 0) + count(row.spend))
  // Every day in the range, so days with no ads show as gaps.
  const daily = Array.from({ length: days }, (_, index) => day(before + days - 1 - index)).map((date) => ({ date, spend: spent.get(date) ?? 0 }))
  const total = (key: string) => kept.reduce((sum, row) => sum + count(row[key] ?? (row.metrics as Record<string, unknown> | undefined)?.[key]), 0)
  return { currency, spend: total("spend"), impressions: total("impressions"), clicks: total("clicks"), conversions: total("conversions"), days: kept.length, daily }
}

/** The last 30 days, or the last 90 when no ads ran in those. `period` says which. */
export async function recentMetaAdsNumbers(accountId: string, adAccountId: string) {
  const month = await metaAdsNumbers(accountId, adAccountId, 30)
  if (month.days) return { ...month, period: 30 }
  return { ...await metaAdsNumbers(accountId, adAccountId, 90), period: 90 }
}
