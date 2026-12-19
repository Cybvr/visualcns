"use client"

import { useAuth } from "@/components/auth-provider"
import { CompanyBookings } from "@/components/company/company-bookings"
import { useCompanyPage } from "@/components/company/company-page-context"

/** The company's bookings. Each goes on its Google Calendar when Calendar is connected in Plugins. */
export default function CompanyBookingsPage() {
  const { user } = useAuth()
  const { company, canSeeVisitors } = useCompanyPage()
  if (!user || !canSeeVisitors) return null
  return <CompanyBookings companyId={company.id} canCancel />
}
