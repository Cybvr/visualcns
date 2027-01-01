import { redirect } from "next/navigation"

/** Reports are a tab in Stats. Each report still opens at its own address under this one. */
export default async function ReportsPage({ params }: { params: Promise<{ clientSlug: string }> }) {
  const { clientSlug } = await params
  redirect(`/dashboard/${encodeURIComponent(clientSlug)}/marketing/analytics?tab=reports`)
}
