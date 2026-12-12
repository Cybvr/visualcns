import { redirect } from "next/navigation"

/** Old /dashboard/{company}/email links (and their folders) move under Marketing. */
export default async function LegacyEmailRedirect({ params }: { params: Promise<{ clientSlug: string; slug?: string[] }> }) {
  const { clientSlug, slug } = await params
  const suffix = slug?.length ? `/${slug.map((part) => encodeURIComponent(part)).join("/")}` : ""
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/marketing/email${suffix}`)
}
