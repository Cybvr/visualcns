import { FieldValue, Timestamp } from "firebase-admin/firestore"
import type Stripe from "stripe"
import { adminServices } from "@/lib/firebase-admin"
import { baseServiceId, cartService, GROWTH_APP_PLAN, isYearly } from "@/lib/cart"
import { notifyPaidOrder, settleOrder } from "@/lib/server/orders"
import { stripeClient } from "@/lib/server/stripe"

export const runtime = "nodejs"

async function payment(session: Stripe.Checkout.Session) {
  if (session.mode !== "payment" || session.payment_status !== "paid" || session.currency !== "usd") return
  const meta = session.metadata
  if (meta?.kind === "visualcns") {
    return servicePayment(meta, session.id, session.amount_total, session.customer_details?.email)
  }
  if (meta?.kind !== "credits" || !meta.orderId) return
  const { db } = adminServices()
  const ref = db.collection("orders").doc(meta.orderId)
  const order = (await ref.get()).data()
  if (!order || order.provider !== "stripe" || order.stripeSessionId !== session.id ||
      order.currency !== "USD" || !order.credits || !order.companyId ||
      Math.round(order.total * 100) !== session.amount_total) throw new Error("Credit order mismatch")
  if (await settleOrder(db, ref, order)) {
    await notifyPaidOrder(ref.id, { ...order, reference: session.id }).catch(() => console.error("Credit receipt failed"))
  }
}

type Renewal = { customer: string; subscription: string; end: number; initial: boolean }

async function servicePayment(meta: Stripe.Metadata, reference: string, cents: number | null,
  email?: string | null, renewal?: Renewal) {
  const service = cartService(meta.serviceId)
  if (!service || !cents || cents !== Number(meta.cents)) throw new Error("Stripe service order mismatch")
  const { db } = adminServices()
  const ref = db.collection("orders").doc("stripe_" + reference)
  const companyId = meta.companyId || ""
  const tier = baseServiceId(service.id)
  const plan = GROWTH_APP_PLAN[tier]
  const now = FieldValue.serverTimestamp()
  const order = {
    provider: "stripe", reference, uid: meta.uid || "", email: email || "", companyId,
    items: [{ id: service.id, name: service.name, amount: cents / 100 }],
    total: cents / 100, currency: "USD", status: "paid", paidAt: now, createdAt: now, updatedAt: now,
  }
  // The invoice and entitlement commit together, even on concurrent retries.
  const created = await db.runTransaction(async tx => {
    if ((await tx.get(ref)).exists) return false
    if (renewal && companyId && plan) {
      const billing = db.collection("visitorBilling").doc(companyId)
      const current = (await tx.get(billing)).data()
      const end = renewal.end * 1000
      if (end > (current?.paidUntil?.toMillis?.() ?? 0) || renewal.initial && end > Date.now() && !current?.stripeSubscriptionId) {
        tx.set(billing, {
          companyId, plan, growthTier: tier, interval: isYearly(service) ? "yearly" : "monthly",
          stripeCustomerId: renewal.customer, stripeSubscriptionId: renewal.subscription,
          status: current?.stripeSubscriptionId === renewal.subscription && current.status === "cancelled" ? "cancelled" : "active",
          paidUntil: Timestamp.fromMillis(Math.max(end, current?.paidUntil?.toMillis?.() ?? 0)), updatedAt: now,
        }, { merge: true })
      }
    }
    tx.create(ref, order)
    return true
  })
  if (created && (!renewal || renewal.initial)) await notifyPaidOrder(ref.id, order).catch(() => console.error("Order notification failed"))
}

async function invoicePaid(invoice: Stripe.Invoice) {
  const details = invoice.parent?.subscription_details
  const meta = details?.metadata
  if (!details || meta?.kind !== "visualcns" || invoice.currency !== "usd" || invoice.status !== "paid") return
  const subscription = typeof details.subscription === "string" ? details.subscription : details.subscription.id
  const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id
  const line = invoice.lines.data[0]
  if (!customer || !line || !invoice.id || invoice.lines.data.length !== 1) throw new Error("Unexpected Stripe invoice")
  await servicePayment(meta, invoice.id, invoice.amount_paid, invoice.customer_email, {
    subscription, customer, end: line.period.end, initial: invoice.billing_reason === "subscription_create",
  })
}

async function subscriptionChanged(sub: Stripe.Subscription, created: number) {
  const { kind, companyId } = sub.metadata
  if (kind !== "visualcns" || !companyId) return
  const { db } = adminServices()
  const ref = db.collection("visitorBilling").doc(companyId)
  await db.runTransaction(async tx => {
    const billing = (await tx.get(ref)).data()
    if (billing?.stripeSubscriptionId !== sub.id || billing.stripeUpdatedAt > created) return
    const cancelled = sub.status === "canceled" || sub.cancel_at_period_end || !!sub.cancel_at
    tx.update(ref, { status: cancelled ? "cancelled" : "active", stripeUpdatedAt: created, updatedAt: FieldValue.serverTimestamp() })
  })
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  if (!secret || !process.env.STRIPE_SECRET_KEY?.trim()) return new Response("Stripe is not configured", { status: 503 })
  let event: Stripe.Event
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") || "", secret)
  } catch {
    return new Response("Invalid signature", { status: 400 })
  }
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await payment(event.data.object)
        break
      case "invoice.paid":
        await invoicePaid(event.data.object)
        break
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await subscriptionChanged(event.data.object, event.created)
        break
    }
    return Response.json({ received: true })
  } catch (error) {
    console.error("Stripe webhook failed", event.id, error instanceof Error ? error.name : "Error")
    return new Response("Webhook failed", { status: 500 })
  }
}
