/** Extra AI credits sold on Settings → Usage, in Naira (Paystack) or dollars (Stripe). The server charges from this list.
 * Priced like the plans: about 250 credits for each dollar. */
const CREDIT_PACKS = [
  { id: "credits-2500", credits: 2500, naira: 5000, usd: 10 },
  { id: "credits-5000", credits: 5000, naira: 10000, usd: 20 },
  { id: "credits-12500", credits: 12_500, naira: 25000, usd: 50 },
  { id: "credits-25000", credits: 25_000, naira: 50000, usd: 100 },
]

export function creditPacks(currency: "USD" | "NGN") {
  const packs = CREDIT_PACKS.map(({ id, credits, usd, naira }) => ({
    id, credits, amount: currency === "USD" ? usd : naira,
  }))
  if (currency === "USD") packs.unshift({ id: "credits-750", credits: 750, amount: 3 })
  return packs
}
