"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Gem } from "lucide-react"

import { toast } from "sonner"
import { usePlanBilling, useSubscription } from "@/components/company/company-plan"
import { CreditCards } from "@/components/company/credit-cards"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/billing"
import { activeGrowthTier } from "@/components/company/plan-pricing"
import { isPlanKey, PLANS, planAccess } from "@/lib/subscription"
import { CompanyDocuments } from "@/components/company/company-documents"
import { UpgradeModal } from "@/components/company/upgrade-modal"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SectionHeader } from "@/components/dashboard/section-header"

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <SectionHeader title={title} />
      {description && <p className="surface-body mt-1">{description}</p>}
    </div>
  )
}

// The same cards and rows as invoices on the Documents tab; opening one goes there.
function InvoiceHistory() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section>
      <SectionHeading title="Billing history" description="Invoices and receipts for this company." />
      <CompanyDocuments
        invoices={invoices}
        contracts={[]}
        documents={[]}
        heading="Invoices"
        emptyDescription="Invoices will appear here when they are issued."
        onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))}
      />
    </section>
  )
}

function Payments() {
  const { company, people } = useCompanyPage()
  const billing = useSubscription(company.id)
  const planBilling = usePlanBilling(company.id)
  const [paymentBusy, setPaymentBusy] = useState(false)
  const access = planAccess(billing)
  const subscribed = Boolean(billing?.subscriptionCode || billing?.stripeSubscriptionId || billing?.polarSubscriptionId)
  const paid = access.state === "active" || access.state === "grace"
  const name = activeGrowthTier(billing)?.name ?? (isPlanKey(billing?.plan) ? PLANS[billing.plan].name : "")
  const title = billing === undefined ? "Loading plan…" : access.state === "trial" ? "Free trial" : paid ? (name ? name + " plan" : "Your plan") : "Free plan"
  const renews = subscribed && billing?.status !== "cancelled"
  const date = (access.state === "active" && renews && billing?.nextPaymentAt?.toMillis?.()) || access.endsAt
  const endDate = date ? formatDate(new Date(date).toISOString().slice(0, 10)) : ""
  function planDescription() {
    if (billing === undefined) return ""
    if (access.state === "trial") return `Your free trial ends on ${endDate}.`
    if (access.state === "grace") return `Please update your payment method to keep access after ${endDate}.`
    if (access.state === "paused") return "Your free plan has no monthly fee. You can upgrade at any time."
    if (renews) return `Your subscription will automatically renew on ${endDate}.`
    return `Your plan ends on ${endDate} and won’t renew automatically.`
  }
  const details = planDescription()
  const [choosing, setChoosing] = useState(false)

  async function managePaymentMethod() {
    if (!billing?.subscriptionCode && !billing?.stripeSubscriptionId && !billing?.polarSubscriptionId) {
      setChoosing(true)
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
    <section id="payments" className="scroll-mt-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Gem className="hidden size-10 shrink-0 sm:block" strokeWidth={1.25} aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <h3 className="surface-title">{title}</h3>
            {paid && billing?.interval && <p className="capitalize">{billing.interval}</p>}
            {details && <p className="surface-caption">{details}</p>}
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => void managePaymentMethod()} disabled={paymentBusy || billing === undefined}>
          {subscribed || paid ? "Adjust plan" : "Choose a plan"}
        </Button>
      </div>
      <UpgradeModal open={choosing} onOpenChange={setChoosing} companyId={company.id} companyName={company.name} billing={billing} seats={people.length} />
      <CreditCards key={company.id} companyId={company.id} />
    </section>
  )
}

export default function CompanyBillingPage() {
  return (
    <CompanySettingsLayout wide>
      <div className="min-w-0 space-y-8">
        <Payments />
        <InvoiceHistory />
      </div>
    </CompanySettingsLayout>
  )
}
