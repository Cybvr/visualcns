import { redirect } from "next/navigation"

/** Social accounts connect from Plugins. Keeps a sign-in's result when it lands here. */
export default async function CompanySocialSettingsPage({ params, searchParams }: { params: Promise<{ clientSlug: string }>; searchParams: Promise<{ social?: string }> }) {
  const { clientSlug } = await params
  const { social } = await searchParams
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings/plugins${social ? `?social=${encodeURIComponent(social)}` : ""}`)
}
