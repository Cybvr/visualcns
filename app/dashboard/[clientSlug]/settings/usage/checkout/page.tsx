"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { CreditPayment } from "@/components/company/credit-payment"
import { companySettingsPath } from "@/components/company/settings-sidebar"

type Order = { paid: boolean; state?: "open" | "complete" | "expired" | null; clientSecret?: string | null; email?: string; credits?: number; total?: number; error?: string }
type Status = "loading" | "form" | "confirming" | "pending" | "paid" | "expired" | "failed"

/** Pays for one credit order, at /settings/usage/checkout?order={id}. A refresh opens the same order. */
export default function CreditCheckoutPage() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const orderId = useSearchParams().get("order") ?? ""
  const usageHref = `${companySettingsPath(company)}/usage`
  const [order, setOrder] = useState<Order>()
  const [status, setStatus] = useState<Status>("loading")
  const [error, setError] = useState("")
  const complete = useCallback(() => setStatus("confirming"), [])

  const request = useCallback(async (reopen: boolean) => {
    const response = await fetch("/api/billing/credits", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user!.getIdToken()}` },
      body: JSON.stringify({ companyId: company.id, orderId, reopen }),
    })
    const body = (await response.json().catch(() => ({}))) as Order
    if (!response.ok) throw new Error(body.error || "Couldn't open checkout. Please try again.")
    return body
  }, [user, company.id, orderId])

  useEffect(() => {
    if (!user) return
    if (!/^[a-zA-Z0-9]{20}$/.test(orderId)) {
      setError("Order not found.")
      setStatus("failed")
      return
    }
    let live = true
    setStatus("loading")
    request(true).then((body) => {
      if (!live) return
      setOrder(body)
      if (body.paid) setStatus("paid")
      else if (body.state === "open" && body.clientSecret) setStatus("form")
      else setStatus(body.state === "complete" ? "confirming" : "expired")
    }).catch((reason) => {
      if (!live) return
      setError(reason instanceof Error ? reason.message : "Couldn't open checkout. Please try again.")
      setStatus("failed")
    })
    return () => { live = false }
  }, [user, orderId, request])

  // Stripe tells the server separately, which can take a few seconds.
  useEffect(() => {
    if (!user || status !== "confirming") return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function check(attempt: number) {
      const paid = await request(false).then((body) => body.paid).catch(() => false)
      if (stopped) return
      if (paid) {
        setStatus("paid")
        window.dispatchEvent(new Event("payment-received"))
      } else if (attempt >= 8) setStatus("pending")
      else timer = setTimeout(() => void check(attempt + 1), 2000)
    }
    void check(0)
    return () => { stopped = true; clearTimeout(timer) }
  }, [user, status, request])

  const label = `${(order?.credits ?? 0).toLocaleString("en")} AI credits`

  return (
    <CompanySettingsLayout>
      {status === "form" && order?.clientSecret ? (
        <CreditPayment
          key={orderId}
          orderId={orderId}
          clientSecret={order.clientSecret}
          email={order.email ?? ""}
          total={`$${(order.total ?? 0).toFixed(2)}`}
          label={label}
          backHref={usageHref}
          complete={complete}
        />
      ) : (
        <div role="status" className="space-y-3 rounded-xl border border-border bg-card p-4 text-center">
          {status === "loading" && <p className="text-muted-foreground">Opening checkout…</p>}
          {status === "confirming" && <p>Checking your payment…</p>}
          {status === "paid" && <p>{label} added to your balance.</p>}
          {status === "expired" && <p>This checkout has expired. Choose a pack again.</p>}
          {status === "failed" && <p>{error}</p>}
          {status === "pending" && (
            <>
              <p>Payment not yet confirmed. Check your balance before paying again.</p>
              <button type="button" className="text-primary" onClick={complete}>Check again</button>
            </>
          )}
          {status !== "loading" && status !== "confirming" && <Link href={usageHref} className="block text-primary">Back to Usage</Link>}
        </div>
      )}
    </CompanySettingsLayout>
  )
}
