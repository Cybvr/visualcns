"use client"

import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanyVisitors } from "@/components/company/company-visitors"

/** Security → Visitors: the front desk's sign-in, who's on site and who has been. */
export default function VisitorsPage() {
  const { company, visitorAgencyId } = useCompanyPage()
  return <CompanyVisitors agencyId={visitorAgencyId} companyId={company.id} slug={company.slug || company.id} />
}
