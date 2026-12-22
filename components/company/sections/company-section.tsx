"use client"

import type { ComponentType } from "react"

import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import BillingsPage from "@/app/dashboard/[clientSlug]/settings/billing/page"
import { companyAbout, GoogleBusinessCard } from "@/components/company/google-business-card"
import CustomersPage from "@/app/dashboard/[clientSlug]/contacts/customers/page"
import BookingsPage from "@/app/dashboard/[clientSlug]/bookings/page"
import BusinessPage from "@/app/dashboard/[clientSlug]/marketing/business/page"
import KeywordsPage from "@/app/dashboard/[clientSlug]/marketing/keywords/page"
import CompetitorsPage from "@/app/dashboard/[clientSlug]/marketing/competitors/page"
import AudiencesPage from "@/app/dashboard/[clientSlug]/marketing/audiences/page"
import { useCompanyPage, type CompanySectionKey } from "@/components/company/company-page-context"
import { AboutSection, SettingsGroup } from "@/components/company/sections/about-section"
import { SectionCards } from "@/components/dashboard/section-header"
import NotificationsPage from "@/app/dashboard/[clientSlug]/notifications/page"
import CompanyAnalyticsPage from "@/app/dashboard/[clientSlug]/settings/analytics/page"
import MarketingReportsPage from "@/app/dashboard/[clientSlug]/marketing/analytics/reports/page"
import { DocumentsSection } from "@/components/company/sections/documents-section"
import LeadsPage from "@/app/dashboard/[clientSlug]/marketing/leads/page"
import TasksPage from "@/app/dashboard/[clientSlug]/tasks/page"
import SocialPage from "@/app/dashboard/[clientSlug]/marketing/social/page"
import OutreachPage from "@/app/dashboard/[clientSlug]/marketing/outreach/page"
import AdsPage from "@/app/dashboard/[clientSlug]/marketing/ads/page"
import WebsitesPage from "@/app/dashboard/[clientSlug]/websites/page"
import DomainsPage from "@/app/dashboard/[clientSlug]/websites/domains/page"
import LibraryPage from "@/app/dashboard/[clientSlug]/marketing/library/page"
import ProjectsPage from "@/app/dashboard/[clientSlug]/marketing/projects/page"
import { TeamSection } from "@/components/company/sections/team-section"
import MarketingPage from "@/components/company/sections/marketing-home"
import CompanyEmailPage from "@/app/dashboard/[clientSlug]/inbox/[[...slug]]/page"
import FinancePage from "@/app/dashboard/[clientSlug]/finance/page"
import VisitorsPage from "@/app/dashboard/[clientSlug]/security/visitors/page"
import InvoicesPage from "@/app/dashboard/[clientSlug]/finance/invoices/page"
import ProductsPage from "@/app/dashboard/[clientSlug]/ecommerce/products/page"
import NewProductPage from "@/app/dashboard/[clientSlug]/ecommerce/products/[id]/page"
import OrdersPage from "@/app/dashboard/[clientSlug]/ecommerce/orders/page"
import StoreCustomersPage from "@/app/dashboard/[clientSlug]/ecommerce/customers/page"
import PayoutsPage from "@/app/dashboard/[clientSlug]/ecommerce/payouts/page"
import BankPage from "@/app/dashboard/[clientSlug]/ecommerce/bank/page"
import StorefrontPage from "@/app/dashboard/[clientSlug]/ecommerce/storefront/page"
import PluginsPage from "@/app/dashboard/[clientSlug]/plugins/page"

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

/** On the dashboard this tab is called Home: two sections, Profile and Team. */
function HomeActivitySection() {
  const { mode, company, canSeeVisitors, admin } = useCompanyPage()
  // Only the company's own people and VisualCNS can see or edit its Google listing.
  const google = canSeeVisitors ? <GoogleBusinessCard
    companyId={company.id}
    about={companyAbout(company)}
    pluginsHref={`/dashboard/${encodeURIComponent(company.slug || company.id)}/plugins`}
    onSaveAbout={admin?.onUpdateCompany}
    showListingActivity={!admin}
  /> : null
  // On the routed company dashboard the card sits on Home itself (app/dashboard/[clientSlug]/page.tsx).
  if (mode !== "tabs") return <NotificationsPage />
  return (
    <SectionCards>
      <div className={admin ? "mx-auto mt-2 min-w-0 max-w-xl" : "mx-auto mt-2 min-w-0 max-w-xl pb-28"}>
        {/* The company's details are edited from the listing's About; the full forms stay in Account. */}
        {google ? <div className={admin ? undefined : "mb-10"}>{google}</div> : <AboutSection singleColumn />}
        {!admin && <div className="mt-10">
          <TeamSection />
        </div>}
      </div>
    </SectionCards>
  )
}

/** About, called Account on the dashboard, with the team under it. The plan lives on Billings. */
function SettingsSection() {
  const { mode, admin } = useCompanyPage()
  if (mode === "tabs") {
    return (
      <CompanySettingsLayout includeTeam={!admin}>
        <div className="min-w-0 max-w-xl">
          <AboutSection singleColumn />
          {!admin && <div className="relative mt-10">
            <SettingsGroup id="company-settings-team" title="Team">
              <TeamSection />
            </SettingsGroup>
          </div>}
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
  if (mode === "routes") return <TasksPage />
  return (
    <>
      <TasksPage />
      {canSeeVisitors && !recordOpen && (
        <section aria-labelledby="marketing-social-heading" className="mt-10">
          <h2 id="marketing-social-heading" className="text-base font-semibold">Social media</h2>
          <SocialPage />
        </section>
      )}
    </>
  )
}

const SECTION_COMPONENTS: Record<CompanySectionKey, ComponentType> = {
  projects: MarketingTabSection,
  creators: LeadsPage,
  social: SocialPage,
  marketing: MarketingPage,
  keywords: KeywordsPage,
  competitors: CompetitorsPage,
  audiences: AudiencesPage,
  leads: LeadsPage,
  outreach: OutreachPage,
  email: CompanyEmailPage,
  ads: AdsPage,
  "finance-home": FinancePage,
  invoices: InvoicesPage,
  storefront: StorefrontPage,
  products: ProductsPage,
  "create-product": NewProductPage,
  orders: OrdersPage,
  "store-customers": StoreCustomersPage,
  payouts: PayoutsPage,
  bank: BankPage,
  "security-home": VisitorsPage,
  sites: WebsitesPage,
  domains: DomainsPage,
  analytics: CompanyAnalyticsPage,
  "marketing-reports": MarketingReportsPage,
  tasks: TasksPage,
  about: SettingsSection,
  business: BusinessPage,
  team: TeamSection,
  activity: HomeActivitySection,
  documents: DriveSection,
  library: LibraryPage,
  "marketing-projects": ProjectsPage,
  assets: AssetsSection,
  billings: BillingsPage,
  customers: CustomersPage,
  plugins: PluginsPage,
  bookings: BookingsPage,
  visitors: VisitorsPage,
}

/**
 * One company section's content. A section the viewer may not see (Visitors,
 * for someone outside the company) shows Projects instead.
 */
export function CompanySection({ section }: { section: CompanySectionKey }) {
  const { sections, mode, admin } = useCompanyPage()
  const canOpenSettings = mode === "tabs" && Boolean(admin) && section === "about"
  const key = canOpenSettings || sections.some((s) => s.key === section) ? section : (sections[0]?.key ?? "projects")
  const Section = SECTION_COMPONENTS[key]
  return <Section />
}
