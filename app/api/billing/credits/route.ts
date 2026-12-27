import { FieldValue } from "firebase-admin/firestore"

import { CREDIT_PACKS } from "@/lib/credit-packs"
import { resolveCaller } from "@/lib/server/marketing-caller"
import { ORDER_KIND } from "@/lib/server/orders"
import { paystack, PaystackError } from "@/lib/server/paystack"
import { stripeCreditCheckout, StripeError } from "@/lib/server/stripe"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Buys a pack of extra credits for a company: saves an order and returns a
 * payment link, Paystack for Naira and Stripe for dollars. The credits are added
 * when the payment is confirmed (settleOrder), by a webhook or, for Paystack,
 * the payer's return.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { companyId?: string; packId?: string; returnTo?: string; currency?: string }
  const caller = await resolveCaller(request, typeof body.companyId === "string" ? body.companyId : "")
  if ("error" in caller) return caller.error
  const { db, companyId, uid } = caller
  const pack = CREDIT_PACKS.find((item) => item.id === body.packId)
  if (!pack) return Response.json({ error: "Choose a pack." }, { status: 400 })

  try {
    const email = String((await db.collection("users").doc(uid).get()).data()?.email || "")
    if (!email) return Response.json({ error: "Your account needs an email address to pay." }, { status: 400 })
    // Back to this company's own pages only.
    const returnTo = typeof body.returnTo === "string" && /^\/dashboard\/[A-Za-z0-9%._~-]+\/settings\/usage$/.test(body.returnTo) ? body.returnTo : "/dashboard"
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin
    const ref = db.collection("orders").doc()
    const dollars = body.currency === "USD"
    const amount = dollars ? pack.usd : pack.naira
    // Paystack sends "vcns_" references back to PaymentReceived.
    const reference = `vcns_${ref.id}`
    await ref.set({
      uid,
      email,
      companyId,
      items: [{ id: pack.id, name: `${pack.credits.toLocaleString("en")} AI credits`, amount }],
      provider: dollars ? "stripe" : "paystack",
      credits: pack.credits,
      subtotal: amount,
      total: amount,
      currency: dollars ? "USD" : "NGN",
      status: "pending",
      reference,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    if (dollars) {
      const session = await stripeCreditCheckout(pack, { successUrl: `${origin}${returnTo}?paid=stripe`, email, metadata: { kind: "credits", orderId: ref.id } })
      await ref.update({ stripeSessionId: session.id })
      return Response.json({ url: session.url })
    }
    const checkout = await paystack<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: { email, amount: pack.naira * 100, currency: "NGN", reference, callback_url: `${origin}${returnTo}`, metadata: { kind: ORDER_KIND, orderId: ref.id, uid } },
    })
    return Response.json({ url: checkout.authorization_url })
  } catch (error) {
    if (error instanceof PaystackError || error instanceof StripeError) return Response.json({ error: error.message }, { status: 502 })
    console.error("Credit purchase failed", error)
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
