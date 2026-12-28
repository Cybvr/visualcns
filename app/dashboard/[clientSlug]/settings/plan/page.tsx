import { redirect } from "next/navigation"

export default async function LegacyPlanPage({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings/billing`)
}
