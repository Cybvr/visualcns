"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CreditCard, Plus } from "lucide-react"
import { toast } from "sonner"

import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CreditCards } from "@/components/company/credit-cards"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/billing"
import { planAccess } from "@/lib/subscription"

/** Settings → Payments: the payment method, its status and the next charge. */
export default function CompanyPaymentsPage() {
  const { company } = useCompanyPage()
  const router = useRouter()
  const billing = useSubscription(company.id)
  const planBilling = usePlanBilling(company.id)
  const [paymentBusy, setPaymentBusy] = useState(false)
  const access = planAccess(billing)
  const nextPayment = billing?.nextPaymentAt?.toMillis?.()
  const nextPaymentDate = nextPayment ? formatDate(new Date(nextPayment).toISOString().slice(0, 10)) : "Not scheduled"
  const billingState = access.state === "trial" ? "Free trial" : access.state === "active" ? "Active" : access.state === "grace" ? "Payment attention needed" : "Free plan"
  const planHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/plan`

  async function managePaymentMethod() {
    if (!billing?.subscriptionCode && !billing?.stripeSubscriptionId && !billing?.polarSubscriptionId) {
      router.push(planHref)
      return
    }
    setPaymentBusy(true)
    try {
      const { url } = await planBilling("manage")
      if (url) window.location.assign(url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "We couldn't open payment settings.")
    } finally {
      setPaymentBusy(false)
    }
  }

  return (
    <CompanySettingsLayout>
      <div className="min-w-0 max-w-2xl">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="surface-caption">Payment method</h3>
          <div className="mt-3">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="surface-caption">Status</p><p className="surface-body mt-1 text-foreground">{billingState}</p></div>
              <div><p className="surface-caption">Next charge</p><p className="surface-body mt-1 text-foreground">{nextPaymentDate}</p></div>
            </div>
            <Button type="button" variant="outline" className="mt-4 w-full" onClick={() => void managePaymentMethod()} disabled={paymentBusy}>
              {billing?.subscriptionCode || billing?.stripeSubscriptionId || billing?.polarSubscriptionId ? <CreditCard className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
              {billing?.subscriptionCode || billing?.stripeSubscriptionId || billing?.polarSubscriptionId ? "Manage payment method" : "Choose a plan"}
            </Button>
          </div>
        </section>
        <CreditCards key={company.id} companyId={company.id} />
      </div>
    </CompanySettingsLayout>
  )
}
