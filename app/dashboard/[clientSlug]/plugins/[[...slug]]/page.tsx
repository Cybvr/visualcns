import { redirect } from "next/navigation"

/** Plugins are in Settings now. Keeps old links working, and a sign-in's result when it lands here. */
export default async function OldPluginsPage({ params, searchParams }: { params: Promise<{ clientSlug: string; slug?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { clientSlug, slug } = await params
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined) query.append(key, item)
  }
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings/plugins${slug?.[0] === "calendar" ? "/calendar" : ""}${query.size ? `?${query}` : ""}`)
}
