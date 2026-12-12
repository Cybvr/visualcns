import { redirect } from "next/navigation"

/** Campaigns moved out of Marketing, to its own page. */
export default async function CampaignsRedirect({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/campaigns`)
}
