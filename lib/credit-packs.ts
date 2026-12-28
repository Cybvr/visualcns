/** Extra AI credits sold on Settings → Usage, in Naira (Paystack) or dollars (Stripe). The server charges from this list. */
const CREDIT_PACKS = [
  { id: "credits-125", credits: 125, naira: 5000, usd: 10 },
  { id: "credits-250", credits: 250, naira: 10000, usd: 20 },
  { id: "credits-625", credits: 625, naira: 25000, usd: 50 },
  { id: "credits-1250", credits: 1250, naira: 50000, usd: 100 },
]

export function creditPacks(currency: "USD" | "NGN") {
  const packs = CREDIT_PACKS.map(({ id, credits, usd, naira }) => ({
    id, credits, amount: currency === "USD" ? usd : naira,
  }))
  if (currency === "USD") packs.unshift({ id: "credits-38", credits: 38, amount: 3 })
  return packs
}
