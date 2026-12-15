import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { TeamSection } from "@/components/company/sections/team-section"

/** Who belongs to this company, at /dashboard/{company}/settings/team. */
export default function CompanyTeamSettingsPage() {
  return (
    <CompanySettingsLayout wide>
      <div className="min-w-0">
        <TeamSection />
      </div>
    </CompanySettingsLayout>
  )
}
