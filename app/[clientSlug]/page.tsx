import { redirect } from "next/navigation"

/**
 * Company pages moved under /dashboard. Old links to /{company} take the owner
 * to their dashboard, which asks anyone else to sign in.
 */
export default async function CompanyRedirect({ params, searchParams }: { params: Promise<{ clientSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ clientSlug }, query] = await Promise.all([params, searchParams])
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((item) => search.append(key, item))
    else if (typeof value === "string") search.append(key, value)
  }
  const suffix = search.toString()
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}${suffix ? `?${suffix}` : ""}`)
}
