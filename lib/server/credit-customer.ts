import type { Firestore } from "firebase-admin/firestore"
import Stripe from "stripe"
import { stripeClient } from "@/lib/server/stripe"

// Private mapping. Never use a customer ID from the browser or a shared company subscription.
export async function creditCustomer(db: Firestore, uid: string, companyId: string, email?: string) {
  const mode = process.env.STRIPE_SECRET_KEY?.includes("_live_") ? "live" : "test"
  const ref = db.collection("stripeCreditCustomers").doc(uid).collection(mode).doc(companyId)
  const existing = (await ref.get()).get("customerId")
  if (existing) return String(existing)
  if (!email) return undefined
  try {
    const customer = await stripeClient().customers.create({ email, metadata: { uid, companyId } },
      { idempotencyKey: ref.path })
    await ref.set({ customerId: customer.id })
    return customer.id
  } catch (error) {
    // A Checkout-only restricted key can still accept one-time purchases.
    if (error instanceof Stripe.errors.StripePermissionError) return undefined
    throw error
  }
}
