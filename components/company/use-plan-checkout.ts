"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useCart } from "@/components/dashboard/use-cart"
import { useLocalCurrency } from "@/components/use-local-currency"
import { usePaystackCheckout } from "@/components/use-paystack-checkout"
import { usePolarCheckout } from "@/components/use-polar-checkout"

/**
 * Buying one plan from a company page: dollars go straight to Polar for that
 * plan, Naira goes straight to Paystack for signed-in buyers, and everyone else
 * through the company's cart. Shared by the plan gates and the plan pickers.
 */
export function usePlanCheckout() {
  const { company } = useCompanyPage()
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const router = useRouter()
  const currency = useLocalCurrency()
  const { add } = useCart()
  const polar = usePolarCheckout()
  const paystack = usePaystackCheckout(`${companyPath}/checkout`)
  const [busy, setBusy] = useState("")

  async function choose(id: string) {
    setBusy(id)
    try {
      if (currency === "USD") {
        await polar.open(id)
        setBusy("")
        return
      }
      if (await paystack.open(id)) return
      add(id)
      router.push(`${companyPath}/cart`)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setBusy("")
    }
  }

  return { choose, busy, companyPath, currency }
}
