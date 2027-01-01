import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { PluginsView } from "@/components/company/plugins-view"

/** The services a company has connected. */
export default function PluginsSettingsPage() {
  return (
    <CompanySettingsLayout wide>
      <PluginsView />
    </CompanySettingsLayout>
  )
}
