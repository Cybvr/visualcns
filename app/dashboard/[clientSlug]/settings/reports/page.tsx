import { redirect } from "next/navigation"

/** Keep legacy report links working. */
export default async function CompanyReportsPage({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/marketing/analytics?tab=reports`)
}
