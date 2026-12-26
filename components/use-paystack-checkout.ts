"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useOptionalAuth } from "@/components/auth-provider"

/**
 * Click to pay in Naira: opens Paystack for one item, using the account's name
 * and email. Paystack sends the payer back to this page, where PaymentReceived
 * confirms it. Guests have no account, so open() returns false.
 */
export function usePaystackCheckout() {
  const auth = useOptionalAuth()
  const user = auth?.user ?? null
  const appUser = auth?.appUser ?? null
  const [opening, setOpening] = useState("")

  async function open(serviceId: string, code = "") {
    const email = user?.email || appUser?.email || ""
    if (!user || !email) return false
    setOpening(serviceId)
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({
          action: "pay",
          items: [serviceId],
          details: { name: appUser?.displayName || user.displayName || email, email, company: appUser?.company || "" },
          returnTo: window.location.pathname,
          code: code.trim(),
        }),
      })
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!response.ok || !body.url) throw new Error(body.error || "Something went wrong. Please try again.")
      window.location.assign(body.url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setOpening("")
    }
    return true
  }

  return { opening, open }
}
