import { redirect } from "next/navigation"

/** Old /dashboard/{company}/email links (and their folders) move to the Inbox. */
export default async function LegacyEmailRedirect({ params }: { params: Promise<{ clientSlug: string; slug?: string[] }> }) {
  const { clientSlug, slug } = await params
  const suffix = slug?.length ? `/${slug.map((part) => encodeURIComponent(part)).join("/")}` : ""
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/inbox${suffix}`)
}
