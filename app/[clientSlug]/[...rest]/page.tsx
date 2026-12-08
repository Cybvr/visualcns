import { redirect } from "next/navigation"

/**
 * Old /{company}/{section} links (campaign links, emails, bookmarks) follow the
 * company pages to /dashboard/{company}/{section}. /{company}/store and
 * /{company}/sign-in have their own routes and stay public.
 */
export default async function CompanySectionRedirect({ params, searchParams }: { params: Promise<{ clientSlug: string; rest: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ clientSlug, rest }, query] = await Promise.all([params, searchParams])
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((item) => search.append(key, item))
    else if (typeof value === "string") search.append(key, value)
  }
  const suffix = search.toString()
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/${rest.map((part) => encodeURIComponent(part)).join("/")}${suffix ? `?${suffix}` : ""}`)
}
