import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"
import { AgentTabs } from "./agent-tabs"

export const metadata = { title: "Agent builder" }

export default function GaiaPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-4 pb-9 sm:px-6">
      <AdminBreadcrumb title="Agent builder" />
      <h1 className="mt-6">Agent builder</h1>
      <AgentTabs />
    </main>
  )
}
