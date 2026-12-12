"use client"

import { useEffect, useState } from "react"

import { AnalyticsSkeleton, AnalyticsView } from "@/components/company/analytics-view"
import { useAuth } from "@/components/auth-provider"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SocialAnalytics } from "@/components/company/social-analytics"
import { watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { onRoster, watchCompanyCampaignPeople, type CampaignPerson } from "@/lib/campaign-people"

/** Client-wide analytics at /{companySlug}/settings/analytics. */
export default function CompanyAnalyticsPage() {
  const { company, projects, invoices, canSeeVisitors } = useCompanyPage()
  const { user } = useAuth()
  const [people, setPeople] = useState<CampaignPerson[]>([])
  const [content, setContent] = useState<CampaignCreative[]>([])
  const [peopleLoaded, setPeopleLoaded] = useState(false)
  const [contentLoaded, setContentLoaded] = useState(false)

  useEffect(() => {
    setPeopleLoaded(false)
    return watchCompanyCampaignPeople(
      company.id,
      (rows) => { setPeople(rows.filter(onRoster)); setPeopleLoaded(true) },
      () => { setPeople([]); setPeopleLoaded(true) },
    )
  }, [company.id])

  useEffect(() => {
    setContentLoaded(false)
    return watchCompanyCampaignCreatives(
      company.id,
      (rows) => { setContent(rows.filter((item) => item.type === "text")); setContentLoaded(true) },
      () => { setContent([]); setContentLoaded(true) },
    )
  }, [company.id])

  return (
    <CompanySettingsLayout wide>
      <div className="min-w-0">
        {!peopleLoaded || !contentLoaded ? (
          <div className="mt-5"><AnalyticsSkeleton scope="company" /></div>
        ) : (
          <div className="mt-5">
            {user && canSeeVisitors && <SocialAnalytics companyId={company.id} />}
            <AnalyticsView
              scope={{ type: "company", companyId: company.id }}
              people={people}
              content={content}
              invoices={invoices}
              campaigns={projects.map((project) => ({ id: project.id, title: project.title }))}
            />
          </div>
        )}
      </div>
    </CompanySettingsLayout>
  )
}
