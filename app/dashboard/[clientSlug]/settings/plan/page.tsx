"use client"

import { CompanyPlan, useSubscription } from "@/components/company/company-plan"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useCompanyPage } from "@/components/company/company-page-context"

/** Settings → Plan: the company's current plan and the plans it can move to. Billing details live on Billing. */
export default function CompanyPlanPage() {
  const { company, people } = useCompanyPage()
  const billing = useSubscription(company.id)
  return (
    <CompanySettingsLayout wide>
      <div className="min-w-0">
        <CompanyPlan companyId={company.id} billing={billing} seats={people.length} expanded className="border-0 p-0" />
      </div>
    </CompanySettingsLayout>
  )
}
