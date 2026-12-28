import Stripe from "stripe"
import { baseServiceId, cartService, isYearly, LISTED_SERVICES, servicePrice } from "@/lib/cart"

export class StripeError extends Error {}

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key || !process.env.STRIPE_WEBHOOK_SECRET?.trim()) throw new StripeError("Dollar payments aren't configured yet.")
  return new Stripe(key)
}

type Checkout = { embedded?: boolean; customer?: string; successUrl: string; email?: string; metadata: Record<string, string> }

async function checkout(input: Checkout, name: string, cents: number, interval?: "month" | "year") {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new StripeError("That item isn't available in dollars.")
  const metadata = { ...input.metadata, cents: String(cents) }
  const session = await stripeClient().checkout.sessions.create({
    mode: interval ? "subscription" : "payment",
    ...(input.customer ? {
      customer: input.customer,
      saved_payment_method_options: { payment_method_save: "enabled" as const },
    } : { customer_email: input.email || undefined }),
    ...(input.embedded ? {
      ui_mode: "elements" as const,
      return_url: input.successUrl,
      billing_address_collection: "required" as const,
    } : {
      success_url: input.successUrl,
      cancel_url: input.successUrl.split("?")[0],
    }),
    adaptive_pricing: { enabled: false },
    metadata,
    subscription_data: interval ? { metadata } : undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: cents,
        product_data: { name },
        recurring: interval ? { interval } : undefined,
      },
    }],
  })
  if (input.embedded ? !session.client_secret : !session.url) throw new StripeError("Couldn't open checkout.")
  return session
}

export function stripeCreditCheckout(pack: { credits: number; usd: number }, input: Checkout) {
  return checkout(input, `${pack.credits} VisualCNS AI credits`, Math.round(pack.usd * 100))
}

export async function stripeCheckout(serviceId: string, input: Checkout) {
  const service = cartService(serviceId)
  if (!service || !LISTED_SERVICES.some(item => item.id === baseServiceId(serviceId))) throw new StripeError("That item isn't for sale.")
  const interval = isYearly(service) ? "year" : service.price.suffix === "/mo" ? "month" : undefined
  const session = await checkout({ ...input, metadata: { ...input.metadata, serviceId } },
    `VisualCNS ${service.name}`, Math.round(servicePrice(service, "USD") * 100), interval)
  return session.url
}
