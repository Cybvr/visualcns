import { redirect } from "next/navigation"

/** Email moved out of Marketing to its own Inbox; old links (and their folders) land there. */
export default async function MarketingEmailRedirect({ params }: { params: Promise<{ clientSlug: string; slug?: string[] }> }) {
  const { clientSlug, slug } = await params
  const suffix = slug?.length ? `/${slug.map((part) => encodeURIComponent(part)).join("/")}` : ""
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/inbox${suffix}`)
}
