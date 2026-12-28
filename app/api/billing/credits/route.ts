import { FieldValue } from "firebase-admin/firestore"

import { creditCustomer } from "@/lib/server/credit-customer"
import { creditPacks } from "@/lib/credit-packs"
import { CREDIT_UNIT, orderCredits } from "@/lib/server/credits"
import { resolveCaller } from "@/lib/server/marketing-caller"
import { ORDER_KIND } from "@/lib/server/orders"
import { paystack, PaystackError } from "@/lib/server/paystack"
import { stripeClient, stripeCreditCheckout, StripeError } from "@/lib/server/stripe"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Buys a pack of extra credits for a company: saves an order and returns a
 * payment link, Paystack for Naira and Stripe for dollars. The credits are added
 * when the payment is confirmed (settleOrder), by a webhook or, for Paystack,
 * the payer's return.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { companyId?: string; embedded?: boolean; orderId?: string; reopen?: boolean; packId?: string; returnTo?: string; currency?: string }
  const caller = await resolveCaller(request, typeof body.companyId === "string" ? body.companyId : "")
  if ("error" in caller) return caller.error
  const { db, companyId, uid } = caller
  if (typeof body.orderId === "string" && /^[a-zA-Z0-9]{20}$/.test(body.orderId)) {
    const order = (await db.collection("orders").doc(body.orderId).get()).data()
    if (!order || order.uid !== uid || order.companyId !== companyId || !order.credits || order.provider !== "stripe") {
      return Response.json({ error: "Order not found." }, { status: 404 })
    }
    if (!body.reopen || order.status === "paid") return Response.json({ paid: order.status === "paid", credits: orderCredits(order) })
    // The checkout page opens, and reopens after a refresh, the same Stripe session.
    if (!order.stripeSessionId) return Response.json({ error: "Order not found." }, { status: 404 })
    try {
      const session = await stripeClient().checkout.sessions.retrieve(order.stripeSessionId)
      return Response.json({
        paid: false,
        state: session.status,
        clientSecret: session.status === "open" ? session.client_secret : null,
        credits: orderCredits(order),
        total: order.total,
      })
    } catch (error) {
      console.error("Credit checkout reopen failed", error instanceof Error ? error.name : "Unknown")
      return Response.json({ error: "Couldn't open checkout. Please try again." }, { status: 502 })
    }
  }
  const currency = body.currency === "USD" ? "USD" : "NGN"
  const pack = creditPacks(currency).find((item) => item.id === body.packId)
  if (!pack) return Response.json({ error: "Choose a pack." }, { status: 400 })

  try {
    const email = String((await db.collection("users").doc(uid).get()).data()?.email || "")
    if (!email) return Response.json({ error: "Your account needs an email address to pay." }, { status: 400 })
    // Back to this company's own pages only.
    const returnTo = typeof body.returnTo === "string" && /^\/dashboard\/[A-Za-z0-9%._~-]+\/settings\/usage$/.test(body.returnTo) ? body.returnTo : "/dashboard"
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin
    const ref = db.collection("orders").doc()
    const dollars = currency === "USD"
    const amount = pack.amount
    // Paystack sends "vcns_" references back to PaymentReceived.
    const reference = `vcns_${ref.id}`
    await ref.set({
      uid,
      email,
      companyId,
      items: [{ id: pack.id, name: `${pack.credits.toLocaleString("en")} AI credits`, amount }],
      provider: dollars ? "stripe" : "paystack",
      credits: pack.credits,
      creditUnit: CREDIT_UNIT,
      subtotal: amount,
      total: amount,
      currency,
      status: "pending",
      reference,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    if (dollars) {
      const embedded = body.embedded === true && !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim()
      const customer = embedded ? await creditCustomer(db, uid, companyId, email) : undefined
      // Embedded payments that leave the site come back to their own checkout page.
      const successUrl = embedded && returnTo !== "/dashboard" ? `${origin}${returnTo}/checkout?order=${ref.id}` : `${origin}${returnTo}?paid=stripe`
      const session = await stripeCreditCheckout({ credits: pack.credits, usd: amount }, { embedded, customer, successUrl, email, metadata: { kind: "credits", orderId: ref.id } })
      await ref.update({ stripeSessionId: session.id })
      if (embedded) return Response.json({ orderId: ref.id })
      return Response.json({ url: session.url })
    }
    const checkout = await paystack<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: { email, amount: amount * 100, currency: "NGN", reference, callback_url: `${origin}${returnTo}`, metadata: { kind: ORDER_KIND, orderId: ref.id, uid } },
    })
    return Response.json({ url: checkout.authorization_url })
  } catch (error) {
    if (error instanceof PaystackError || error instanceof StripeError) return Response.json({ error: error.message }, { status: 502 })
    console.error("Credit purchase failed", error instanceof Error ? error.name : "Unknown")
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
