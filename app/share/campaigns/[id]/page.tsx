import { redirect } from "next/navigation"

/** The old shared-campaign address now opens Schedules. */
export default async function SharedCampaignRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/share/schedules/${encodeURIComponent(id)}`)
}
