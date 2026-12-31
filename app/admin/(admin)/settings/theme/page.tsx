import { AppSettings } from "@/components/account/app-settings"
import { SettingsHeader } from "../settings-header"

export const metadata = { title: "Theme" }

export default function ThemePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-9 sm:px-6">
      <SettingsHeader active="theme" />
      <AppSettings />
    </main>
  )
}
