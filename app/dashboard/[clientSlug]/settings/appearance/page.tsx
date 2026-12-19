import { ThemeSettings } from "@/components/account/theme-settings"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { SettingsGroup } from "@/components/settings/settings-ui"

export default function AppearanceSettingsPage() {
  return (
    <CompanySettingsLayout>
      <div className="mt-5 min-w-0 pb-10">
        <SettingsGroup title="Theme" card={false}>
          <ThemeSettings />
        </SettingsGroup>
      </div>
    </CompanySettingsLayout>
  )
}
