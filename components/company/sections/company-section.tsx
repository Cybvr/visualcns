"use client"

import type { ComponentType } from "react"

import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { CompanyBillings } from "@/components/company/company-billings"
import { companyAbout, GoogleBusinessCard } from "@/components/company/google-business-card"
import { CustomersSection } from "@/components/company/sections/customers-section"
import { useCompanyPage, type CompanySectionKey } from "@/components/company/company-page-context"
import { CompanyVisitors } from "@/components/company/company-visitors"
import { AboutSection, SettingsGroup } from "@/components/company/sections/about-section"
import { SectionCards } from "@/components/dashboard/section-header"
import { ActivitySection } from "@/components/company/sections/activity-section"
import { AnalyticsSection } from "@/components/company/sections/analytics-section"
import { DocumentsSection } from "@/components/company/sections/documents-section"
import { LeadsPage } from "@/components/company/sections/creators-section"
import { ProjectsSection } from "@/components/company/sections/projects-section"
import { SocialSection } from "@/components/company/sections/social-section"
import { NgaiSection } from "@/components/company/sections/ngai-section"
import { SitesSection } from "@/components/company/sections/sites-section"
import { DomainsSection } from "@/components/company/sections/domains-section"
import { TeamSection } from "@/components/company/sections/team-section"
import { OutreachSection, AdsSection, AudiencesSection, CompetitorsSection, KeywordsSection, MarketingFlowSection } from "@/components/company/sections/marketing-flow"
import { CompanyEmailSection } from "@/components/company/sections/company-email-section"
import { EcommerceHomeSection, FinanceHomeSection, SecurityHomeSection, WebsitesHomeSection } from "@/components/company/sections/area-homes"
import { BankSection, CreateProductSection, InvoicesSection, OrdersSection, PayoutsSection, ProductsSection, StoreCustomersSection, StorefrontSection } from "@/components/company/sections/ecommerce-sections"
import { MarketingPlanGate } from "@/components/company/marketing-plan-gate"
import { SitesPlanGate } from "@/components/company/sites-plan-gate"

/** Websites, Sites and Domains are one area: they open on the Sites plans. */
const SITES_SECTIONS: CompanySectionKey[] = ["websites-home", "sites", "domains"]

/** Marketing opens on its plans; the website flow follows once a plan is active. */
function MarketingGateSection() {
  return (
    <MarketingPlanGate>
      <MarketingFlowSection />
    </MarketingPlanGate>
  )
}

/** Documents and media in one grid. An open document takes the whole page. On the dashboard it's Artifacts, with assets in it too. */
function DriveSection() {
  const { mode } = useCompanyPage()
  return <DocumentsSection view={mode === "routes" ? "documents" : "artifacts"} />
}

/** Images and videos, uploaded or from campaigns. */
function AssetsSection() {
  return <DocumentsSection view="assets" />
}

/** The company's VisualCNS subscription and plan billing. */
function BillingsSection() {
  return <CompanyBillings />
}

/** On the dashboard this tab is called Home: two sections, Profile and Team. */
function HomeActivitySection() {
  const { mode, company, canSeeVisitors, admin } = useCompanyPage()
  // Only the company's own people and its agency can see or edit its Google listing.
  const google = canSeeVisitors ? <GoogleBusinessCard
    companyId={company.id}
    about={companyAbout(company)}
    onSaveAbout={admin?.onUpdateCompany}
  /> : null
  // On the routed company dashboard the card sits on Home itself (app/dashboard/[clientSlug]/page.tsx).
  if (mode !== "tabs") return <ActivitySection />
  return (
    <SectionCards>
      <div className="mx-auto mt-2 min-w-0 max-w-xl pb-28">
        {/* The company's details are edited from the listing's About; the full forms stay in Account. */}
        {google ? <div className="mb-10">{google}</div> : <AboutSection singleColumn />}
        <div className="mt-10">
          <TeamSection />
        </div>
      </div>
    </SectionCards>
  )
}

function VisitorsSection() {
  const { company, visitorAgencyId } = useCompanyPage()
  return <CompanyVisitors agencyId={visitorAgencyId} companyId={company.id} slug={company.slug || company.id} />
}

/** About, called Account on the dashboard, with the team under it. The plan lives on Billings. */
function SettingsSection() {
  const { mode } = useCompanyPage()
  if (mode === "tabs") {
    return (
      <CompanySettingsLayout includeTeam>
        <div className="min-w-0 max-w-xl">
          <AboutSection singleColumn />
          <div className="relative mt-10">
            <SettingsGroup id="company-settings-team" title="Team">
              <TeamSection />
            </SettingsGroup>
          </div>
        </div>
      </CompanySettingsLayout>
    )
  }
  return (
    <>
      <AboutSection />
    </>
  )
}

/**
 * On the dashboard, Marketing: the campaigns, and under them the social media accounts.
 * One page, no switch. An open campaign takes the page on its own.
 */
function MarketingTabSection() {
  const { mode, canSeeVisitors, recordOpen } = useCompanyPage()
  if (mode === "routes") return <ProjectsSection />
  return (
    <>
      <ProjectsSection />
      {canSeeVisitors && !recordOpen && (
        <section aria-labelledby="marketing-social-heading" className="mt-10">
          <h2 id="marketing-social-heading" className="text-base font-semibold">Social media</h2>
          <SocialSection />
        </section>
      )}
    </>
  )
}

const SECTION_COMPONENTS: Record<CompanySectionKey, ComponentType> = {
  projects: MarketingTabSection,
  creators: LeadsPage,
  social: SocialSection,
  marketing: MarketingGateSection,
  keywords: KeywordsSection,
  competitors: CompetitorsSection,
  audiences: AudiencesSection,
  leads: LeadsPage,
  outreach: OutreachSection,
  email: CompanyEmailSection,
  ads: AdsSection,
  "websites-home": WebsitesHomeSection,
  "finance-home": FinanceHomeSection,
  invoices: InvoicesSection,
  "ecommerce-home": EcommerceHomeSection,
  storefront: StorefrontSection,
  products: ProductsSection,
  "create-product": CreateProductSection,
  orders: OrdersSection,
  "store-customers": StoreCustomersSection,
  payouts: PayoutsSection,
  bank: BankSection,
  "security-home": SecurityHomeSection,
  ngai: NgaiSection,
  sites: SitesSection,
  domains: DomainsSection,
  analytics: AnalyticsSection,
  tasks: ProjectsSection,
  about: SettingsSection,
  team: TeamSection,
  activity: HomeActivitySection,
  documents: DriveSection,
  assets: AssetsSection,
  billings: BillingsSection,
  customers: CustomersSection,
  visitors: VisitorsSection,
}

/**
 * One company section's content. A section the viewer may not see (Visitors,
 * for someone outside the company) shows Projects instead.
 */
export function CompanySection({ section }: { section: CompanySectionKey }) {
  const { sections } = useCompanyPage()
  const key = sections.some((s) => s.key === section) ? section : (sections[0]?.key ?? "projects")
  const Section = SECTION_COMPONENTS[key]
  const content = <Section />
  return SITES_SECTIONS.includes(key) ? <SitesPlanGate>{content}</SitesPlanGate> : content
}
