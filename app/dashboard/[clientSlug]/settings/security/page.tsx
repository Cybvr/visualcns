"use client"

import { SecuritySettings } from "@/components/account/security-settings"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"

export default function SecuritySettingsPage() {
  return (
    <CompanySettingsLayout>
      <div className="mt-5 min-w-0 pb-10">
        <SecuritySettings />
      </div>
    </CompanySettingsLayout>
  )
}
