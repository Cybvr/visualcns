import { AboutSection } from "@/components/company/sections/about-section"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"

/** General settings on phones, where /settings itself is the list of settings pages. */
export default function CompanyGeneralSettingsPage() {
  return (
    <CompanySettingsLayout>
      <AboutSection singleColumn formStyle />
    </CompanySettingsLayout>
  )
}
