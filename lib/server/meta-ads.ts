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

/** Zernio lists come back under one key or another; the first array found is the list. */
function rowsOf(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[]
  if (value && typeof value === "object") for (const item of Object.values(value)) if (Array.isArray(item)) return item as Record<string, unknown>[]
  return []
}

const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0

/**
 * The last days' results from Zernio's synced daily rows, added up in the account's main currency.
 * Reach isn't added, since it only de-duplicates within a day.
 */
export async function metaAdsNumbers(accountId: string, days = 30) {
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)
  const result = await zernio("/ads/timeline", { query: { accountId, fromDate: day(days - 1), toDate: day(0) } }).catch(() => null)
  const rows = rowsOf(result)
  if (!rows.length) return { currency: "", spend: 0, impressions: 0, clicks: 0, conversions: 0, days: 0 }
  // A day can have one row per currency; keep the one most rows use.
  const currencies = rows.map((row) => text(row.currency)).filter(Boolean)
  const currency = currencies.sort((a, b) => currencies.filter((c) => c === b).length - currencies.filter((c) => c === a).length)[0] || ""
  const kept = currency ? rows.filter((row) => text(row.currency) === currency) : rows
  const total = (key: string) => kept.reduce((sum, row) => sum + count(row[key] ?? (row.metrics as Record<string, unknown> | undefined)?.[key]), 0)
  return { currency, spend: total("spend"), impressions: total("impressions"), clicks: total("clicks"), conversions: total("conversions"), days: kept.length }
}
