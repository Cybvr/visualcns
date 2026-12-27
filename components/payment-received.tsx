"use client"

import { useEffect } from "react"
import type { User } from "firebase/auth"
import { toast } from "sonner"

// One confirmation per payment, even with more than one sign-in provider on the page.
const handled = new Set<string>()

function tidy(keys: string[]) {
  const url = new URL(window.location.href)
  for (const key of keys) url.searchParams.delete(key)
  window.history.replaceState(window.history.state, "", url.toString())
}

/** Says a payment worked on whichever page the payment provider sent the payer back to. */
export function PaymentReceived({ user, loading }: { user: User | null; loading: boolean }) {
  useEffect(() => {
    if (loading) return
    const params = new URLSearchParams(window.location.search)
    if (params.get("paid") === "stripe") {
      tidy(["paid", "item"])
      window.setTimeout(() => toast.info("Checkout complete. Waiting for payment confirmation."))
      window.setTimeout(() => window.dispatchEvent(new Event("payment-received")), 5000)
      return
    }
    if (params.get("paid") === "polar" && !handled.has("polar")) {
      handled.add("polar")
      // Waits for the toaster to be on the page.
      window.setTimeout(() => toast.success("Payment received."))
      // Polar tells the server separately, so give it a moment before reloading the numbers.
      window.setTimeout(() => window.dispatchEvent(new Event("payment-received")), 5000)
      tidy(["paid", "item", "checkout_id"])
      return
    }
    // Only our one-off orders; plan subscriptions are confirmed by usePaymentReturn.
    const reference = params.get("reference") || ""
    if (!reference.startsWith("vcns_") || handled.has(reference)) return
    handled.add(reference)
    void (async () => {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" }
        if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`
        const response = await fetch("/api/checkout", { method: "POST", headers, body: JSON.stringify({ action: "verify", reference }) })
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        if (!response.ok) throw new Error(body.error || "We couldn't confirm the payment.")
        toast.success("Payment received.")
        window.dispatchEvent(new Event("payment-received"))
      } catch (reason) {
        toast.error(reason instanceof Error ? reason.message : "We couldn't confirm the payment.")
      }
      tidy(["reference", "trxref"])
    })()
  }, [user, loading])

  return null
}
