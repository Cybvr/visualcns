import { redirect } from "next/navigation"

/** Campaigns moved out of Marketing, to Schedules. */
export default async function CampaignsRedirect({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/schedules`)
}
