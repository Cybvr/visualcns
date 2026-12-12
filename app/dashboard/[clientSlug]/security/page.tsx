import { redirect } from "next/navigation"

/** The Security area has no home of its own: it opens on Visitors. */
export default async function SecurityPage({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/security/visitors`)
}
