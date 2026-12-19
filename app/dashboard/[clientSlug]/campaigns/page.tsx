import { redirect } from "next/navigation"

/** The old Campaigns address now opens Schedules. */
export default async function CampaignsRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ clientSlug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { clientSlug } = await params
  const search = await searchParams
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item))
    else if (typeof value === "string") query.set(key, value)
  }
  const suffix = query.toString()
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/schedules${suffix ? `?${suffix}` : ""}`)
}
