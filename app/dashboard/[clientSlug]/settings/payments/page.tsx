import { redirect } from "next/navigation"

export default async function LegacyPaymentsPage({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings/billing#payments`)
}
