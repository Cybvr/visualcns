import { redirect } from "next/navigation"

/** Campaigns moved out of Marketing, to Autopilot. */
export default async function CampaignsRedirect({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/autopilot`)
}
