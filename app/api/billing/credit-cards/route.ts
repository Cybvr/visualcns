import Stripe from "stripe"
import { creditCustomer } from "@/lib/server/credit-customer"
import { resolveCaller } from "@/lib/server/marketing-caller"
import { stripeClient } from "@/lib/server/stripe"

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!body || typeof body.companyId !== "string" || !["list", "add", "remove", "default"].includes(body.action)) {
    return Response.json({ error: "Invalid card request." }, { status: 400 })
  }
  const caller = await resolveCaller(request, body.companyId)
  if ("error" in caller) return caller.error
  const { db, uid, companyId } = caller
  try {
    const stripe = stripeClient()
    const email = body.action === "add" ? (await db.collection("users").doc(uid).get()).get("email") : undefined
    const customer = await creditCustomer(db, uid, companyId, email)
    if (!customer) {
      if (body.action === "list") return Response.json({ cards: [] })
      return Response.json({ error: "Saving cards is unavailable for this account." }, { status: 403 })
    }
    if (body.action === "add") {
      const intent = await stripe.setupIntents.create({ customer, usage: "on_session", allowed_payment_method_types: ["card"] })
      return Response.json({ clientSecret: intent.client_secret })
    }
    const methods = await stripe.customers.listPaymentMethods(customer, { type: "card", limit: 100, allow_redisplay: "always" })
    if (body.action === "list") {
      const profile = await stripe.customers.retrieve(customer)
      if (profile.deleted) return Response.json({ cards: [] })
      const cards = methods.data.map(({ id, card }) => ({
        id, brand: card?.brand, last4: card?.last4, month: card?.exp_month, year: card?.exp_year,
        preferred: profile.invoice_settings.default_payment_method === id,
      }))
      return Response.json({ cards })
    }
    const card = methods.data.find(method => method.id === body.id)
    if (!card) return Response.json({ error: "Card not found." }, { status: 404 })
    if (body.action === "default") {
      await stripe.customers.update(customer, { invoice_settings: { default_payment_method: card.id } })
    } else {
      await stripe.paymentMethods.detach(card.id)
    }
    return Response.json({ ok: true })
  } catch (error) {
    const denied = error instanceof Stripe.errors.StripePermissionError
    return Response.json({ error: denied ? "Card management is not enabled for this account." : "Couldn't update payment methods." }, { status: denied ? 403 : 502 })
  }
}
